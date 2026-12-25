<!---
  Shared camera and image selection inputs for ferropoly-main check-in uploads.
  Copyright © 2026 Christian Kuster, christian@kusti.ch
  Created: 25.12.2026
-->
<template>
  <div class="flex flex-col gap-4">
    <FileUpload
        mode="basic"
        name="demo[]"
        accept="image/*"
        :pt="{input: {capture: 'environment'}}"
        :max-file-size="10000000"
        invalid-file-size-message="Datei {0} ist zu gross. Die maximale Dateigrösse beträgt {1}."
        :disabled="disabled"
        auto
        custom-upload
        choose-label="Foto aufnehmen"
        class="w-full"
        @select="$emit('select', $event)"
    >
      <template #chooseicon>
        <FontAwesomeIcon :icon="faCamera" />
      </template>
    </FileUpload>

    <FileUpload
        mode="basic"
        name="demo[]"
        accept="image/*"
        :max-file-size="10000000"
        invalid-file-size-message="Datei {0} ist zu gross. Die maximale Dateigrösse beträgt {1}."
        :disabled="disabled"
        auto
        custom-upload
        choose-label="Bild auswählen"
        class="w-full"
        @select="$emit('select', $event)"
    >
      <template #chooseicon>
        <FontAwesomeIcon :icon="faImage" />
      </template>
    </FileUpload>
  </div>
</template>

<script setup>
import FileUpload from 'primevue/fileupload';
import {FontAwesomeIcon} from '@fortawesome/vue-fontawesome';
import {faCamera, faImage} from '@fortawesome/free-solid-svg-icons';

defineProps({
  disabled: {
    type:    Boolean,
    default: false
  }
});

defineEmits(['select']);
</script>