import { onMounted, ref } from "vue";

/** Loads a screen's data on mount. When calls overlap, only the latest counts. */
export function useLoader(fetcher, initial) {
  const data = ref(initial);
  const loading = ref(true);
  const error = ref(null);
  let latest = 0;

  const load = async () => {
    const request = ++latest;
    loading.value = true;
    error.value = null;
    try {
      const result = await fetcher();
      if (request === latest) data.value = result;
    } catch (err) {
      if (request === latest) error.value = err;
    } finally {
      if (request === latest) loading.value = false;
    }
  };

  onMounted(load);

  return { data, loading, error, load };
}
