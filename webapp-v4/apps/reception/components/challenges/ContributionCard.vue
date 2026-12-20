<template>
  <button type="button" class="contribution-card" :class="{pending: contribution.reviewRequired()}">
    <strong>{{ teamName }}</strong>
    <span v-if="contribution.reviewRequired()" class="review-status">
      <i class="pi pi-exclamation-triangle" aria-hidden="true"></i> Beurteilung erforderlich
    </span>
    <span v-for="(entry, index) in contribution.contributions" :key="entry._id ?? index" class="entry">
      <span v-if="entry.text" class="text">{{ entry.text }}</span>
      <span v-if="entry.picBucketId"><i class="pi pi-image" aria-hidden="true"></i> Medium hochgeladen</span>
    </span>
  </button>
</template>

<script setup>
defineProps({
  contribution: {type: Object, required: true},
  teamName: {type: String, required: true}
});
</script>

<style scoped lang="scss">
.contribution-card { text-align: left; background: white; border: 1px solid #d1d5db; border-radius: 0.5rem; padding: 1rem; cursor: pointer; min-width: 0; }
.contribution-card.pending { background: #fef3c7; border: 2px solid #d97706; }
.contribution-card:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
.entry, .entry > span, .review-status { display: block; margin-top: 0.5rem; }
.review-status { color: #92400e; font-weight: 700; }
.text { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>