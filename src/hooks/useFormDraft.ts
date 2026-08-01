import { useState, useEffect, useCallback } from 'react';
import { saveFormDraft, getFormDraft, clearFormDraft } from '../services/navigationState';

/**
 * Reusable hook to auto-save and restore form drafts, preventing user data loss on navigation or refresh.
 */
export function useFormDraft<T extends Record<string, any>>(formId: string, initialValues: T) {
  const [formData, setFormData] = useState<T>(() => {
    const saved = getFormDraft<T>(formId);
    return saved ? { ...initialValues, ...saved } : initialValues;
  });

  const [isDirty, setIsDirty] = useState(false);

  // Sync draft to localStorage on change
  useEffect(() => {
    if (!formId) return;
    saveFormDraft(formId, formData);

    // Check if form differs from initial
    const hasChanged = Object.keys(formData).some(
      (key) => formData[key] !== initialValues[key]
    );
    setIsDirty(hasChanged);
  }, [formId, formData, initialValues]);

  const updateField = useCallback((field: keyof T, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  const updateForm = useCallback((fields: Partial<T>) => {
    setFormData((prev) => ({
      ...prev,
      ...fields,
    }));
  }, []);

  const resetForm = useCallback(() => {
    setFormData(initialValues);
    clearFormDraft(formId);
    setIsDirty(false);
  }, [formId, initialValues]);

  return {
    formData,
    setFormData,
    updateField,
    updateForm,
    resetForm,
    isDirty,
    clearDraft: () => clearFormDraft(formId),
  };
}
