<!---
  List with all submitted texts
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 12.12.2026
-->
<template>
  <section v-if="contributions.length" class="challenge-text-list">
    <h3>Übermittelte Texte</h3>
    <article v-for="contribution in contributions" :key="contribution._id" class="challenge-text-entry">
      <p class="challenge-text-content">{{ contribution.text || (contribution.picBucketId ? 'Bildbeweis hochgeladen' : '') }}</p>
      <time class="challenge-text-timestamp" :datetime="contribution.timestamp">
        {{ formatDateTime(contribution.timestamp) }}
      </time>
    </article>
  </section>
</template>

<script setup>
import {formatDateTime} from '../../../../common/lib/formatters';

defineProps({
  contributions: {
    type:    Array,
    default: () => []
  }
});
</script>

<style scoped lang="scss">
.challenge-text-list {
  display: grid;
  gap: 0.75rem;
  margin-top: 1rem;
}

.challenge-text-entry {
  padding: 0.75rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.25rem;
  background: #f8fafc;
}

.challenge-text-content {
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.challenge-text-timestamp {
  display: block;
  margin-top: 0.5rem;
  color: #475569;
  font-size: 0.875rem;
}
</style>
