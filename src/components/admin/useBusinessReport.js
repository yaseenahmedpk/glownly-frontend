import { ref } from "vue";
import { useLoader } from "../staff/useLoader";
import { getBusinessOptions } from "../../services/branchService";

// Kept between reports, so that the next one opens on the same business.
const businessId = ref(null);

/** A report about one business, chosen with BusinessPicker. `fetcher(businessId)` loads it. */
export function useBusinessReport(fetcher, initial = null) {
  const businesses = ref([]);
  const { data, loading, error, load } = useLoader(async () => {
    if (!businesses.value.length) businesses.value = (await getBusinessOptions()).data.data;
    if (!businesses.value.some(({ id }) => id === businessId.value)) {
      businessId.value = businesses.value[0]?.id ?? null;
    }
    return businessId.value ? fetcher(businessId.value) : initial;
  }, initial);

  // Never show one business's figures under another one's name.
  const changeBusiness = (id) => {
    businessId.value = id;
    data.value = initial;
    return load();
  };

  return { businesses, businessId, changeBusiness, data, loading, error, load };
}
