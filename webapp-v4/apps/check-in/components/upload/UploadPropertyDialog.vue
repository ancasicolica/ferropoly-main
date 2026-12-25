<!---
  Optional property selection dialog for ferropoly-main check-in uploads.
  Copyright © 2026 Christian Kuster, christian@kusti.ch
  Created: 25.12.2026
-->
<template>
  <Dialog
      :visible="visible"
      header="Ort auswählen"
      modal
      :closable="false"
      :close-on-escape="false"
      :dismissable-mask="false"
      @update:visible="$emit('update:visible', $event)"
  >
    <div class="flex flex-col gap-4">
      <p>Gehört das Bild zu einem Ort, das Du kaufen willst?</p>
      <Select
          id="property-select"
          :model-value="selectedProperty"
          :options="[{uuid: null, name: 'Kein Ort', distance: null}, ...nearestProperties]"
          option-label="name"
          option-value="uuid"
          placeholder="Wähle einen Ort aus"
          class="w-full"
          :disabled="disabled"
          @update:model-value="$emit('update:selectedProperty', $event)"
      >
        <template #option="slotProps">
          <div class="flex justify-between items-center">
            <span>{{ slotProps.option.name }}</span>
            <span
                v-if="slotProps.option.distance !== null"
                class="text-sm text-surface-500"
            >
              &nbsp;{{ Math.round(slotProps.option.distance) }} km
            </span>
          </div>
        </template>
      </Select>
    </div>
    <template #footer>
      <Button type="button" label="weiter" @click="$emit('confirm')" />
    </template>
  </Dialog>
</template>

<script setup>
import Dialog from 'primevue/dialog';
import Select from 'primevue/select';
import Button from 'primevue/button';

defineProps({
  visible: {
    type:    Boolean,
    default: false
  },
  selectedProperty: {
    type:    String,
    default: null
  },
  nearestProperties: {
    type:    Array,
    default: () => []
  },
  disabled: {
    type:    Boolean,
    default: false
  }
});

defineEmits(['update:visible', 'update:selectedProperty', 'confirm']);
</script>