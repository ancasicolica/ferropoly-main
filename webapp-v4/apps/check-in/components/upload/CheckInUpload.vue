<!---
  Uploading pictures in Check-in
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 16.01.2026
-->

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-col gap-2">
      <h1 class="text-2xl font-bold">Bilder hochladen</h1>
      <p>Während dem Spiel kannst Du Bilder an die Zentrale senden: um zu belegen, dass ihr an einem Ort seid oder
        einfach so zum Spass.</p>
      <p class="text-sm text-surface-500 dark:text-surface-400">Die Bilder sind nach dem Spiel für alle teilnehmenden
        Teams sichtbar und werden 30 Tage nach dem Spiel automatisch gelöscht.</p>
    </div>

    <div
        v-if="gameplayStore.gameActive"
        class="flex flex-col gap-4 mt-4"
    >
      <ImageUploadInputs
          :disabled="isUploading || propertyDialogVisible"
          @select="onFileSelect"
      />

      <div
          v-if="isUploading"
          class="flex items-center gap-2 text-primary font-medium"
      >
        <i class="pi pi-spin pi-spinner"></i>
        <span>Bild wird verarbeitet und hochgeladen...</span>
      </div>

      <p v-if="isUploading && retryStatus" role="status" class="text-sm text-primary">
        {{ retryStatus }}
      </p>

      <div
          v-if="uploadSuccess"
          class="p-4 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-lg flex flex-col gap-2"
      >
        <div class="flex items-center gap-2">
          <i class="pi pi-check-circle"></i>
          <span>Das Bild wurde erfolgreich hochgeladen!</span>
        </div>
        <img
            v-if="uploadedThumbnailUrl"
            :src="uploadedThumbnailUrl"
            alt="Hochgeladenes Bild"
            class="w-full rounded-lg mt-2"
        />
      </div>

      <UploadPropertyDialog
          v-model:visible="propertyDialogVisible"
          v-model:selected-property="selectedProperty"
          :nearest-properties="nearestProperties"
          :disabled="isUploading"
          @confirm="confirmPropertySelection"
      />
    </div>

    <div
        v-else
        class="p-4 bg-yellow-100 dark:bg-yellow-900/30 text-black dark:text-yellow-300 rounded-lg"

    >
      <p>Bilder können nur während dem Spiel hochgeladen werden.</p>
    </div>

    <div v-if="pendingPictures.length" class="p-4 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg flex flex-col gap-2" role="status">
      <p>{{ pendingPictures.length }} Bild(er) auf diesem Gerät für dieses Team gespeichert und noch nicht hochgeladen.</p>
      <p class="text-sm">Die Bilder bleiben nur in diesem Browser erhalten. Bei geöffneter App und aktivem Spiel werden sie automatisch hochgeladen, sobald die Verbindung wieder besteht. Bitte Browserdaten nicht löschen.</p>
      <Button type="button" :disabled="isUploading || !gameplayStore.gameActive" @click="uploadPendingPictures">
        Gespeicherte Bilder jetzt hochladen
      </Button>
      <p v-if="!gameplayStore.gameActive" class="text-sm">Ein Upload ist nur während eines aktiven Spiels möglich.</p>
    </div>

  </div>
</template>

<script setup>
import Button from 'primevue/button';
import {useGameplayStore} from '../../../../lib/store/GameplayStore';
import ImageUploadInputs from './ImageUploadInputs.vue';
import UploadPropertyDialog from './UploadPropertyDialog.vue';
import {useCheckInUpload} from '../../lib/useCheckInUpload';

const gameplayStore = useGameplayStore();
const {
  isUploading,
  uploadSuccess,
  uploadedThumbnailUrl,
  retryStatus,
  selectedProperty,
  propertyDialogVisible,
  pendingPictures,
  nearestProperties,
  uploadPendingPictures,
  onFileSelect,
  confirmPropertySelection
} = useCheckInUpload();

defineExpose({onFileSelect, isUploading, retryStatus, propertyDialogVisible});
</script>

<style scoped lang="scss">
</style>
