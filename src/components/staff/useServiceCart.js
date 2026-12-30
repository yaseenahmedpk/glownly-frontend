import { computed, onScopeDispose, reactive, ref, watch } from "vue";
import { getServices } from "../../services/serviceService";

/** Quick taps are saved together. */
const SAVE_DELAY = 500;
const MAX_QUANTITY = 99;
/** The API accepts this many different services on one job. */
const MAX_SERVICES = 50;

const cents = (value) => Math.round((Number(value) || 0) * 100);

/**
 * The active services a branch offers, with that branch's prices, kept together
 * by category. A service linked to no branch at all is offered everywhere,
 * without a price.
 */
export const optionsForBranch = (services, branchId) => {
  const groups = new Map();
  for (const service of services) {
    if (!Number(service.is_active)) continue;
    const rows = service.branch_services ?? [];
    const here = rows.find((row) => Number(row.branch_id) === Number(branchId) && Number(row.is_active));
    if (rows.length && !here) continue;

    const categoryId = service.category?.id ?? service.service_category_id ?? null;
    if (!groups.has(categoryId)) groups.set(categoryId, []);
    groups.get(categoryId).push({
      serviceId: service.id,
      name: service.name,
      price: Math.max(0, Number(here?.price) || 0),
      imageUrl: service.image_url || "",
      categoryId,
      category: service.category?.name?.trim() || "",
    });
  }
  return [...groups.values()].flat();
};

/**
 * The services of one customer's bill, with the same rules as the shop app.
 * While a job is running (`startSaving`) every change is also saved on the job,
 * so that the cart survives leaving the page.
 */
export function useServiceCart() {
  const status = ref("loading"); // loading | failed | ready
  const services = ref([]);
  const branchId = ref(null);
  const items = ref([]);
  const saveFailed = ref(false);
  // False while the services already saved on a job could not be read: they must not be replaced.
  const known = ref(true);

  let source = {};
  let latest = 0;
  let save = null;
  let timer = null;
  let saving = null;
  let unsaved = false;

  const options = computed(() => (status.value === "ready" ? optionsForBranch(services.value, branchId.value) : []));
  const total = computed(() => items.value.reduce((sum, item) => sum + cents(item.price) * item.quantity, 0) / 100);
  const count = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0));
  const hasUnpriced = computed(() => items.value.some((item) => !item.price));
  // Without services, or when they cannot be loaded, the amount is typed instead.
  const needsService = computed(
    () => !items.value.length && (status.value === "loading" || options.value.length > 0),
  );
  const payload = computed(() =>
    known.value
      ? items.value.map(({ serviceId, quantity, price }) => ({
          service_id: serviceId,
          quantity,
          ...(price > 0 && { price }),
        }))
      : undefined,
  );

  /** Prices belong to a branch. Services saved on the job keep the price they were added with. */
  const applyBranch = () => {
    if (status.value !== "ready") return;
    const byId = new Map(options.value.map((option) => [option.serviceId, option]));
    items.value = items.value.flatMap((item) => {
      const option = byId.get(item.serviceId);
      if (item.saved) return [{ ...item, price: item.price || option?.price || 0 }];
      return option ? [{ ...option, quantity: item.quantity }] : [];
    });
  };

  /** `loadSaved` reads the services of a job that is already running. */
  const load = async (from) => {
    source = from;
    branchId.value = from.branchId;
    if (from.loadSaved) known.value = false;
    await retry();
  };

  const retry = async () => {
    const request = ++latest;
    const needsSaved = !known.value;
    status.value = "loading";
    const [list, saved] = await Promise.allSettled([
      getServices({ business_id: source.businessId }),
      needsSaved ? source.loadSaved() : null,
    ]);
    if (request !== latest) return;

    if (needsSaved && saved.status === "fulfilled") {
      items.value = saved.value
        .filter((row) => row.service_id)
        .map((row) => ({
          serviceId: row.service_id,
          name: row.name,
          price: Number(row.price) || 0,
          imageUrl: row.image_url || "",
          quantity: Number(row.quantity) || 1,
          saved: true,
        }));
      known.value = true;
    }
    if (list.status === "fulfilled") services.value = list.value.data.services ?? [];
    status.value = list.status === "fulfilled" && known.value ? "ready" : "failed";
    applyBranch();
  };

  const setBranch = (id) => {
    branchId.value = id;
    applyBranch();
  };

  const run = async () => {
    while (unsaved && save) {
      const current = save;
      unsaved = false;
      try {
        await current(payload.value);
        if (save === current) saveFailed.value = false;
      } catch {
        if (save !== current) return;
        unsaved = true;
        saveFailed.value = true;
        return;
      }
    }
  };

  /** Saves now what is not saved yet. */
  const flush = () => {
    clearTimeout(timer);
    saving ??= run().finally(() => {
      saving = null;
    });
    return saving;
  };

  /** Before a job is closed: no save may arrive after it. */
  const pause = async () => {
    clearTimeout(timer);
    await saving;
    clearTimeout(timer);
  };

  const startSaving = (request) => {
    save = request;
  };

  const stopSaving = () => {
    clearTimeout(timer);
    save = null;
    unsaved = false;
    saveFailed.value = false;
  };

  const change = (list) => {
    items.value = list;
    if (!save) return;
    unsaved = true;
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DELAY);
  };

  const quantityOf = (serviceId) => items.value.find((item) => item.serviceId === serviceId)?.quantity ?? 0;

  /** A quantity below 1 removes the line. */
  const setQuantity = (serviceId, quantity) =>
    change(
      items.value.flatMap((item) => {
        if (item.serviceId !== serviceId) return [item];
        return quantity >= 1 ? [{ ...item, quantity: Math.min(quantity, MAX_QUANTITY) }] : [];
      }),
    );

  const toggle = (option) => {
    if (quantityOf(option.serviceId)) setQuantity(option.serviceId, 0);
    else if (items.value.length < MAX_SERVICES) change([...items.value, { ...option, quantity: 1 }]);
  };

  /** Empties the cart for the next customer. */
  const clear = () => {
    stopSaving();
    items.value = [];
  };

  // The page was left within the save delay: the last tap still counts.
  onScopeDispose(flush);

  return reactive({
    status, options, items, total, count, hasUnpriced, needsService, payload, saveFailed,
    load, retry, setBranch, quantityOf, setQuantity, toggle, clear,
    startSaving, stopSaving, pause, flush,
  });
}

/**
 * The bill amount: filled in from the services and still free to change.
 * Services without a price leave a typed amount alone.
 */
export function useBillAmount(cart) {
  const amount = ref("");
  watch(
    () => cart.total,
    (total, before = 0) => {
      if (total !== before) amount.value = total > 0 ? total.toFixed(2) : "";
    },
    { immediate: true },
  );
  const adjustment = computed(() =>
    cart.items.length && cents(amount.value) > 0 ? (cents(amount.value) - cents(cart.total)) / 100 : 0,
  );
  return { amount, adjustment };
}
