<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { Modal } from "bootstrap";
import { useI18n } from "vue-i18n";
import { RouterLink } from "vue-router";
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Filler,
} from "chart.js";
import { Line, Doughnut } from "vue-chartjs";
import { VueDatePicker } from "@vuepic/vue-datepicker";
import "@vuepic/vue-datepicker/dist/main.css";
import {
  getSuperAdminDashboard,
  getSuperAdminDashboardFilters,
} from "../../services/dashboardService";
import { handleApiError } from "../../helpers/handleApiError";
import { useToast } from "../../helpers/useToast";

ChartJS.register(
  Title,
  Tooltip,
  Legend,
  ArcElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Filler,
);

const { t, locale } = useI18n();
const { toast } = useToast();

const loading = ref(true);
const data = ref(null);
const categories = ref([]);
const packages = ref([]);

const preset = ref("this_month");
const customRange = ref(null);
const filters = reactive({
  account_type: "",
  status: "",
  category_id: "",
  package_id: "",
});

const presets = [
  { key: "this_month", label: "sa_this_month" },
  { key: "last_month", label: "sa_last_month" },
  { key: "last_3_months", label: "sa_last_3_months" },
  { key: "this_year", label: "sa_this_year" },
  { key: "custom", label: "sa_custom" },
];

const toYmd = (d) => {
  const date = new Date(d);
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${day}`;
};

const resolveRange = () => {
  const now = new Date();
  switch (preset.value) {
    case "last_month":
      return [
        new Date(now.getFullYear(), now.getMonth() - 1, 1),
        new Date(now.getFullYear(), now.getMonth(), 0),
      ];
    case "last_3_months":
      return [new Date(now.getFullYear(), now.getMonth() - 2, 1), new Date(now.getFullYear(), now.getMonth() + 1, 0)];
    case "this_year":
      return [new Date(now.getFullYear(), 0, 1), new Date(now.getFullYear(), 11, 31)];
    case "custom":
      return customRange.value?.length === 2 ? customRange.value : null;
    default:
      return [
        new Date(now.getFullYear(), now.getMonth(), 1),
        new Date(now.getFullYear(), now.getMonth() + 1, 0),
      ];
  }
};

const activeFilterCount = computed(
  () => Object.values(filters).filter((v) => v !== "").length,
);
const isDirty = computed(() => preset.value !== "this_month" || activeFilterCount.value > 0);

let requestSeq = 0;
const fetchData = async () => {
  const range = resolveRange();
  if (!range) return;

  const params = { from: toYmd(range[0]), to: toYmd(range[1]) };
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "") params[key] = value;
  });

  const seq = ++requestSeq;
  loading.value = true;
  try {
    const response = await getSuperAdminDashboard(params);
    if (seq === requestSeq) data.value = response.data;
  } catch (error) {
    if (seq === requestSeq) toast(handleApiError(error, t), "error", 4000);
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
};

const fetchFilterOptions = async () => {
  try {
    const response = await getSuperAdminDashboardFilters();
    categories.value = response.data.categories || [];
    packages.value = response.data.packages || [];
  } catch (error) {
    toast(handleApiError(error, t), "error", 4000);
  }
};

const selectPreset = (key) => {
  preset.value = key;
  if (key !== "custom") customRange.value = null;
};

const resetFilters = () => {
  preset.value = "this_month";
  customRange.value = null;
  Object.keys(filters).forEach((key) => (filters[key] = ""));
};

watch([preset, customRange, () => ({ ...filters })], fetchData, { deep: true });

onMounted(() => {
  fetchFilterOptions();
  fetchData();
});

const notificationModal = ref(null);
const selectedNotification = ref(null);
let notificationModalInstance = null;

onMounted(() => {
  notificationModalInstance = new Modal(notificationModal.value);
});

const openNotification = (notification) => {
  selectedNotification.value = notification;
  notificationModalInstance.show();
};

onBeforeUnmount(() => notificationModalInstance?.dispose());

const numberFormat = (value) => new Intl.NumberFormat(locale.value === "ms" ? "ms-MY" : "en-US").format(value ?? 0);
const moneyFormat = (value) =>
  `RM ${new Intl.NumberFormat(locale.value === "ms" ? "ms-MY" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value ?? 0)}`;

const rangeLabel = computed(() => {
  if (!data.value?.range) return "";
  const fmt = (d) =>
    new Date(`${d}T00:00:00`).toLocaleDateString(locale.value === "ms" ? "ms-MY" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return `${fmt(data.value.range.from)} – ${fmt(data.value.range.to)}`;
});

const icons = {
  business: "M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21",
  users: "M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z",
  userPlus: "M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM3 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 019.374 21c-2.331 0-4.512-.645-6.374-1.766z",
  badge: "M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z",
  check: "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  card: "M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z",
  scissors: "M7.848 8.25l1.536.887M7.848 8.25a3 3 0 11-5.196-3 3 3 0 015.196 3zm1.536.887a2.165 2.165 0 011.083 1.839c.005.351.054.695.14 1.024M9.384 9.137l2.077 1.199M7.848 15.75l1.536-.887m-1.536.887a3 3 0 11-5.196 3 3 3 0 015.196-3zm1.536-.887a2.165 2.165 0 001.083-1.838c.005-.352.054-.695.14-1.025m-1.223 2.863l2.077-1.199m0-3.328a4.323 4.323 0 012.068-1.379l5.325-1.628a4.5 4.5 0 012.48-.044l.803.215-7.794 4.5m-2.882-1.664A4.331 4.331 0 0010.607 12m3.736 0l7.794 4.5-.802.215a4.5 4.5 0 01-2.48-.043l-5.326-1.629a4.324 4.324 0 01-2.068-1.379M14.343 12l-2.882 1.664",
  cash: "M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
};

const cards = computed(() => {
  const c = data.value?.cards || {};
  return [
    { key: "registered_businesses", label: "sa_registered_businesses", hint: "sa_in_period", value: numberFormat(c.registered_businesses), tone: "indigo", icon: icons.business },
    { key: "employees", label: "sa_employees", hint: "sa_in_period", value: numberFormat(c.employees), tone: "teal", icon: icons.badge },
    { key: "customers", label: "sa_customers", hint: "sa_up_to_period_end", value: numberFormat(c.customers), tone: "blue", icon: icons.users },
    { key: "new_customers", label: "sa_new_customers", hint: "sa_in_period", value: numberFormat(c.new_customers), tone: "green", icon: icons.userPlus },
    { key: "active_businesses", label: "sa_active_businesses", hint: "sa_currently", value: numberFormat(c.active_businesses), tone: "violet", icon: icons.check },
    { key: "active_subscriptions", label: "sa_active_subscriptions", hint: "sa_currently", value: numberFormat(c.active_subscriptions), tone: "amber", icon: icons.card },
    { key: "completed_visits", label: "sa_completed_visits", hint: "sa_in_period", value: numberFormat(c.completed_visits), tone: "rose", icon: icons.scissors },
    { key: "revenue", label: "sa_revenue", hint: "sa_in_period", value: moneyFormat(c.revenue), tone: "slate", icon: icons.cash },
  ];
});

const trendData = computed(() => {
  const trend = data.value?.trend;
  const labels = (trend?.labels || []).map((l) => {
    if (trend.granularity === "month") {
      return new Date(`${l}-01T00:00:00`).toLocaleDateString(locale.value === "ms" ? "ms-MY" : "en-GB", { month: "short", year: "2-digit" });
    }
    return new Date(`${l}T00:00:00`).toLocaleDateString(locale.value === "ms" ? "ms-MY" : "en-GB", { day: "numeric", month: "short" });
  });
  return {
    labels,
    datasets: [
      {
        label: t("sa_new_businesses"),
        data: trend?.businesses || [],
        borderColor: "#4f46e5",
        backgroundColor: "rgba(79,70,229,0.12)",
        fill: true,
        tension: 0.35,
        pointRadius: 2,
        pointHoverRadius: 5,
      },
      {
        label: t("sa_new_customers"),
        data: trend?.customers || [],
        borderColor: "#10b981",
        backgroundColor: "rgba(16,185,129,0.1)",
        fill: true,
        tension: 0.35,
        pointRadius: 2,
        pointHoverRadius: 5,
      },
    ],
  };
});

const trendOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: "index", intersect: false },
  plugins: { legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8 } } },
  scales: {
    y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: "rgba(0,0,0,0.05)" } },
    x: { grid: { display: false }, ticks: { maxTicksLimit: 10 } },
  },
};

const statusColors = { active: "#10b981", trial: "#6366f1", expired: "#f59e0b", cancelled: "#ef4444" };
const subscriptionBreakdown = computed(() => data.value?.subscription_breakdown || []);
const subscriptionTotal = computed(() => subscriptionBreakdown.value.reduce((sum, s) => sum + s.total, 0));
const doughnutData = computed(() => ({
  labels: subscriptionBreakdown.value.map((s) => t(`sa_sub_${s.status}`)),
  datasets: [
    {
      data: subscriptionBreakdown.value.map((s) => s.total),
      backgroundColor: subscriptionBreakdown.value.map((s) => statusColors[s.status]),
      borderWidth: 0,
    },
  ],
}));
const doughnutOptions = {
  responsive: true,
  maintainAspectRatio: false,
  cutout: "68%",
  plugins: { legend: { display: false } },
};
</script>

<template>
  <div class="sa-dashboard">
    <div class="sa-header">
      <div>
        <h4 class="font-weight-bold mb-1">{{ $t("sa_title") }}</h4>
        <p class="text-muted mb-0">
          {{ $t("sa_subtitle") }}
          <span v-if="rangeLabel" class="sa-range-pill">{{ rangeLabel }}</span>
        </p>
      </div>
    </div>

    <div class="sa-filters">
      <div class="sa-presets" role="tablist">
        <button
          v-for="p in presets"
          :key="p.key"
          type="button"
          class="sa-preset"
          :class="{ active: preset === p.key }"
          @click="selectPreset(p.key)"
        >
          {{ $t(p.label) }}
        </button>
      </div>

      <div v-if="preset === 'custom'" class="sa-filter-item sa-datepicker">
        <VueDatePicker
          v-model="customRange"
          range
          :enable-time-picker="false"
          :placeholder="$t('sa_select_date_range')"
        />
      </div>

      <div class="sa-filter-item">
        <select v-model="filters.account_type" class="form-control sa-select" :aria-label="$t('sa_account_type')">
          <option value="">{{ $t("sa_all_account_types") }}</option>
          <option value="1">{{ $t("sa_independent") }}</option>
          <option value="2">{{ $t("sa_team") }}</option>
        </select>
      </div>
      <div class="sa-filter-item">
        <select v-model="filters.category_id" class="form-control sa-select" :aria-label="$t('sa_category')">
          <option value="">{{ $t("sa_all_categories") }}</option>
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <div class="sa-filter-item">
        <select v-model="filters.package_id" class="form-control sa-select" :aria-label="$t('sa_package')">
          <option value="">{{ $t("sa_all_packages") }}</option>
          <option v-for="p in packages" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </div>
      <div class="sa-filter-item">
        <select v-model="filters.status" class="form-control sa-select" :aria-label="$t('sa_status')">
          <option value="">{{ $t("sa_all_statuses") }}</option>
          <option value="1">{{ $t("sa_active") }}</option>
          <option value="0">{{ $t("sa_inactive") }}</option>
        </select>
      </div>

      <button v-if="isDirty" type="button" class="btn btn-outline-secondary sa-reset" @click="resetFilters">
        {{ $t("reset") }}
        <span v-if="activeFilterCount" class="sa-badge">{{ activeFilterCount }}</span>
      </button>
    </div>

    <div class="row">
      <div v-for="card in cards" :key="card.key" class="col-xl-3 col-md-6 mb-3">
        <div class="sa-card" :class="`tone-${card.tone}`">
          <div class="sa-card-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" :d="card.icon" />
            </svg>
          </div>
          <div class="sa-card-body">
            <p class="sa-card-label">{{ $t(card.label) }}</p>
            <div v-if="loading && !data" class="sa-skeleton"></div>
            <h3 v-else class="sa-card-value" :class="{ 'sa-fade': loading }">{{ card.value }}</h3>
            <span class="sa-card-hint">{{ $t(card.hint) }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="row">
      <div class="col-lg-8 mb-3">
        <div class="sa-panel">
          <div class="sa-panel-head">
            <h6 class="mb-0">{{ $t("sa_growth_trend") }}</h6>
            <span class="text-muted small">{{ $t("sa_growth_trend_hint") }}</span>
          </div>
          <div class="sa-chart" :class="{ 'sa-fade': loading }">
            <Line :data="trendData" :options="trendOptions" />
          </div>
        </div>
      </div>
      <div class="col-lg-4 mb-3">
        <div class="sa-panel">
          <div class="sa-panel-head">
            <h6 class="mb-0">{{ $t("sa_subscriptions") }}</h6>
            <span class="text-muted small">{{ $t("sa_subscriptions_hint") }}</span>
          </div>
          <div class="sa-doughnut-wrap" :class="{ 'sa-fade': loading }">
            <div class="sa-doughnut">
              <Doughnut :data="doughnutData" :options="doughnutOptions" />
              <div class="sa-doughnut-center">
                <strong>{{ numberFormat(subscriptionTotal) }}</strong>
                <span>{{ $t("sa_total") }}</span>
              </div>
            </div>
            <ul class="sa-legend">
              <li v-for="s in subscriptionBreakdown" :key="s.status">
                <span class="dot" :style="{ background: statusColors[s.status] }"></span>
                <span class="flex-grow-1">{{ $t(`sa_sub_${s.status}`) }}</span>
                <strong>{{ numberFormat(s.total) }}</strong>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <div class="row">
      <div class="col-12 mb-3">
        <div class="sa-panel">
          <div class="sa-panel-head">
            <h6 class="mb-0">{{ $t("sa_recent_notifications") }}</h6>
          </div>
          <div class="table-responsive">
            <table class="table sa-table mb-0">
              <thead>
                <tr>
                  <th>{{ $t("sa_notification_id") }}</th>
                  <th>{{ $t("sa_notification_title") }}</th>
                  <th>{{ $t("sa_sent_at") }}</th>
                  <th>{{ $t("sa_reads") }}</th>
                  <th class="text-end">{{ $t("sa_view") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!data?.recent_notifications?.length">
                  <td colspan="5" class="text-center text-muted py-4">{{ $t("no_data_found") }}</td>
                </tr>
                <tr v-for="n in data?.recent_notifications || []" :key="n.id">
                  <td>#{{ n.id }}</td>
                  <td class="font-weight-bold">{{ n.title }}</td>
                  <td>{{ n.created_at }}</td>
                  <td>{{ numberFormat(n.reads_count) }}</td>
                  <td class="text-end">
                    <button type="button" class="sa-eye-btn" :title="$t('sa_view')" @click="openNotification(n)">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <div class="modal fade" ref="notificationModal" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content sa-modal" v-if="selectedNotification">
          <div class="modal-header">
            <div class="sa-modal-heading">
              <span class="sa-modal-id">#{{ selectedNotification.id }}</span>
              <h5 class="modal-title">{{ selectedNotification.title }}</h5>
            </div>
            <button type="button" class="close" aria-label="Close" @click="notificationModalInstance.hide()">
              <span aria-hidden="true">&times;</span>
            </button>
          </div>
          <div class="modal-body">
            <div class="sa-meta">
              <div class="sa-meta-item">
                <span class="sa-meta-label">{{ $t("sa_sent_at") }}</span>
                <span class="sa-meta-value">{{ selectedNotification.created_at }}</span>
              </div>
              <div class="sa-meta-item">
                <span class="sa-meta-label">{{ $t("sa_reads") }}</span>
                <span class="sa-meta-value">{{ numberFormat(selectedNotification.reads_count) }}</span>
              </div>
              <div class="sa-meta-item">
                <span class="sa-meta-label">{{ $t("sa_audience") }}</span>
                <span class="sa-meta-value">{{ selectedNotification.group || "—" }}</span>
              </div>
              <div class="sa-meta-item">
                <span class="sa-meta-label">{{ $t("sa_status") }}</span>
                <span class="sa-status align-self-start" :class="selectedNotification.is_active ? 'on' : 'off'">
                  {{ selectedNotification.is_active ? $t("sa_active") : $t("sa_inactive") }}
                </span>
              </div>
            </div>

            <div class="sa-section-label">{{ $t("sa_message") }}</div>
            <div class="sa-message">{{ selectedNotification.message }}</div>

            <template v-if="selectedNotification.translations?.ms?.title">
              <div class="sa-section-label">Bahasa Melayu</div>
              <div class="sa-message">
                <strong class="d-block mb-1">{{ selectedNotification.translations.ms.title }}</strong>
                {{ selectedNotification.translations.ms.message }}
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>

    <div class="row">
      <div class="col-12 mb-3">
        <div class="sa-panel">
          <div class="sa-panel-head">
            <h6 class="mb-0">{{ $t("sa_recent_businesses") }}</h6>
            <span class="text-muted small">{{ $t("sa_all_time_totals", { count: numberFormat(data?.totals?.businesses) }) }}</span>
          </div>
          <div class="table-responsive">
            <table class="table sa-table mb-0">
              <thead>
                <tr>
                  <th>{{ $t("sa_business") }}</th>
                  <th>{{ $t("sa_owner") }}</th>
                  <th>{{ $t("sa_account_type") }}</th>
                  <th>{{ $t("sa_package") }}</th>
                  <th>{{ $t("sa_status") }}</th>
                  <th>{{ $t("sa_registered_on") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!data?.recent_businesses?.length">
                  <td colspan="6" class="text-center text-muted py-4">{{ $t("no_data_found") }}</td>
                </tr>
                <tr v-for="b in data?.recent_businesses || []" :key="b.id">
                  <td class="font-weight-bold"><RouterLink :to="`/businesses/${b.id}`">{{ b.name }}</RouterLink></td>
                  <td>{{ b.owner || "—" }}</td>
                  <td>{{ b.account_type }}</td>
                  <td>{{ b.package || "—" }}</td>
                  <td>
                    <span class="rm-pill" :class="b.status ? 'is-success' : 'is-danger'">
                      {{ b.status ? $t("sa_active") : $t("sa_inactive") }}
                    </span>
                  </td>
                  <td>{{ b.created_at }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sa-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; }
.sa-range-pill { display: inline-block; margin-left: 8px; padding: 2px 10px; border-radius: 999px; background: #eef2ff; color: #4338ca; font-size: 12px; font-weight: 600; }

.sa-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; background: #fff; border: 1px solid #eceef3; border-radius: 12px; padding: 12px 14px; margin-bottom: 20px; box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04); }
.sa-presets { display: inline-flex; background: #f3f4f8; border-radius: 10px; padding: 3px; }
.sa-preset { border: 0; background: transparent; padding: 6px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; color: #6b7280; cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.sa-preset:hover { color: #111827; }
.sa-preset.active { background: #fff; color: #4338ca; box-shadow: 0 1px 3px rgba(16, 24, 40, 0.12); }
.sa-filter-item { min-width: 150px; }
.sa-datepicker { min-width: 240px; }
.sa-select { height: 38px; font-size: 13px; border-radius: 8px; }
.sa-reset { height: 38px; display: inline-flex; align-items: center; gap: 6px; }
.sa-badge { background: #4338ca; color: #fff; border-radius: 999px; font-size: 11px; min-width: 18px; height: 18px; line-height: 18px; text-align: center; padding: 0 5px; }

.sa-card { display: flex; align-items: center; gap: 14px; background: #fff; border: 1px solid #eceef3; border-radius: 14px; padding: 18px; height: 100%; box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04); transition: transform 0.15s, box-shadow 0.15s; }
.sa-card:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(16, 24, 40, 0.08); }
.sa-card-icon { flex: 0 0 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
.sa-card-body { min-width: 0; }
.sa-card-label { margin: 0 0 2px; font-size: 13px; color: #6b7280; font-weight: 600; }
.sa-card-value { margin: 0; font-weight: 700; color: #111827; line-height: 1.2; }
.sa-card-hint { font-size: 11px; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.04em; }
.sa-skeleton { height: 28px; width: 70px; border-radius: 6px; background: linear-gradient(90deg, #f1f2f6 25%, #e5e7ee 50%, #f1f2f6 75%); background-size: 200% 100%; animation: sa-shimmer 1.2s infinite; margin: 2px 0; }
@keyframes sa-shimmer { to { background-position: -200% 0; } }
.sa-fade { opacity: 0.5; transition: opacity 0.15s; }

.tone-indigo .sa-card-icon { background: #eef2ff; color: #4f46e5; }
.tone-teal .sa-card-icon { background: #ccfbf1; color: #0f766e; }
.tone-blue .sa-card-icon { background: #e0f2fe; color: #0369a1; }
.tone-green .sa-card-icon { background: #dcfce7; color: #15803d; }
.tone-violet .sa-card-icon { background: #f3e8ff; color: #7e22ce; }
.tone-amber .sa-card-icon { background: #fef3c7; color: #b45309; }
.tone-rose .sa-card-icon { background: #ffe4e6; color: #be123c; }
.tone-slate .sa-card-icon { background: #e2e8f0; color: #334155; }

.sa-panel { background: #fff; border: 1px solid #eceef3; border-radius: 14px; padding: 18px; height: 100%; box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04); }
.sa-panel-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; }
.sa-chart { height: 300px; }
.sa-doughnut-wrap { display: flex; flex-direction: column; align-items: center; gap: 16px; }
.sa-doughnut { position: relative; width: 190px; height: 190px; }
.sa-doughnut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; }
.sa-doughnut-center strong { font-size: 24px; color: #111827; line-height: 1; }
.sa-doughnut-center span { font-size: 12px; color: #9ca3af; }
.sa-legend { list-style: none; padding: 0; margin: 0; width: 100%; }
.sa-legend li { display: flex; align-items: center; gap: 8px; padding: 6px 0; font-size: 13px; color: #4b5563; border-bottom: 1px dashed #eceef3; }
.sa-legend li:last-child { border-bottom: 0; }
.sa-legend .dot { width: 10px; height: 10px; border-radius: 50%; }

.sa-table th { padding: 12px 16px; border: 0; background: #f9fafb; color: #6b7280; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; white-space: nowrap; }
.sa-table td { height: 60px; padding: 10px 16px; border-top: 1px solid #f1f2f6; color: #374151; font-size: 14px; vertical-align: middle; }
.sa-table tbody tr:hover { background: #faf8fc; }
.sa-table td.font-weight-bold { color: #1a1a2e; }
.sa-eye-btn { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; padding: 0; border: 1px solid #e0e3ea; border-radius: 8px; background: #fff; color: #4b5563; cursor: pointer; transition: all 0.15s; }
.sa-eye-btn:hover { background: #eef2ff; border-color: #c7d2fe; color: #4338ca; }

.sa-modal { border: 0; border-radius: 14px; overflow: hidden; box-shadow: 0 20px 50px rgba(16, 24, 40, 0.25); }
.sa-modal .modal-header { align-items: flex-start; padding: 18px 22px; border-bottom: 1px solid #eceef3; background: #f9fafc; }
.sa-modal-heading { min-width: 0; }
.sa-modal-id { display: inline-block; margin-bottom: 4px; padding: 1px 8px; border-radius: 999px; background: #eef2ff; color: #4338ca; font-size: 12px; font-weight: 700; }
.sa-modal .modal-title { font-size: 17px; font-weight: 700; color: #111827; line-height: 1.35; word-break: break-word; }
.sa-modal .close { margin: -4px -6px 0 12px; padding: 4px 8px; font-size: 26px; font-weight: 400; line-height: 1; color: #6b7280; opacity: 1; text-shadow: none; }
.sa-modal .close:hover { color: #111827; }
.sa-modal .modal-body { padding: 20px 22px 24px; }
.sa-meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px 18px; margin-bottom: 20px; }
.sa-meta-item { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.sa-meta-label, .sa-section-label { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: #9ca3af; }
.sa-meta-value { font-size: 14px; font-weight: 600; color: #111827; }
.sa-section-label { margin-bottom: 6px; }
.sa-message { margin-bottom: 18px; padding: 12px 14px; background: #f6f7fb; border: 1px solid #eceef3; border-radius: 10px; font-size: 14px; line-height: 1.6; color: #374151; white-space: pre-line; word-break: break-word; }
.sa-message:last-child { margin-bottom: 0; }
.sa-status { padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; }
.sa-status.on { background: #dcfce7; color: #15803d; }
.sa-status.off { background: #fee2e2; color: #b91c1c; }

@media (max-width: 767px) {
  .sa-presets { width: 100%; overflow-x: auto; }
  .sa-filter-item, .sa-datepicker { flex: 1 1 100%; }
}
</style>
