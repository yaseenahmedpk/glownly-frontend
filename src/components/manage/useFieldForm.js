import { computed, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { handleApiError } from "../../helpers/handleApiError";

/**
 * State for a FormFields form. `fields` is a ref; a field with `show(form)` that
 * answers false is hidden and not checked.
 */
export function useFieldForm(fields, initial, save) {
  const { t } = useI18n();
  const form = reactive({});
  const saving = ref(false);
  const formError = ref("");

  const reset = (values = {}) => {
    fields.value.forEach(({ key, type, fallback }) => {
      const value = values?.[key] ?? fallback ?? null;
      if (type === "switch") form[key] = Boolean(Number(value));
      else if (type === "number") form[key] = value === null ? "" : Number(value);
      else form[key] = value ?? (type === "select" ? null : "");
    });
  };
  reset(initial);

  const visible = computed(() => fields.value.filter((field) => !field.show || field.show(form)));
  watch(form, () => { formError.value = ""; });

  const problem = () => {
    for (const { key, label, type, required, min, max } of visible.value) {
      const value = form[key];
      if (value === "" || value === null) {
        if (required) return t("mg_field_required", { field: label });
      } else if (type === "number" && ((min !== undefined && value < min) || (max !== undefined && value > max))) {
        return max === undefined
          ? t("mg_field_min", { field: label, min })
          : t("mg_field_between", { field: label, min: min ?? 0, max });
      }
    }
    return "";
  };

  /** True when saved. */
  const submit = async () => {
    formError.value = problem();
    if (formError.value || saving.value) return false;
    saving.value = true;
    try {
      const payload = Object.fromEntries(
        fields.value.map(({ key }) => [key, typeof form[key] === "string" ? form[key].trim() || null : form[key]]),
      );
      await save(payload);
      return true;
    } catch (err) {
      formError.value = handleApiError(err, t).join(" ");
      return false;
    } finally {
      saving.value = false;
    }
  };

  return { form, visible, saving, formError, reset, submit };
}
