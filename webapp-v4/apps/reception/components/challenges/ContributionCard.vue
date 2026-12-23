<template>
  <button type="button" class="contribution-card" :class="{
    pending: contribution.reviewRequired(),
    approved: contribution.review?.accomplished === true,
    rejected: contribution.review?.accomplished === false
  }">
    <strong class="team-name">{{ teamName }}</strong>
    <span class="entries">
      <span v-for="(entry, index) in contribution.contributions" :key="entry._id ?? index" class="entry">
        <time v-if="entry.timestamp" class="entry-time">{{ formatEntryTime(entry.timestamp) }}</time>
        <span class="entry-content">
          <span v-if="entry.text" class="text">{{ truncateText(entry.text) }}</span>
          <span v-if="entry.picBucketId"><i class="pi pi-image" aria-hidden="true"></i> Medium hochgeladen</span>
        </span>
      </span>
    </span>
    <span class="status-band">{{ statusLabel() }}</span>
  </button>
</template>

<script setup>
const props = defineProps({
  contribution: {type: Object, required: true},
  teamName: {type: String, required: true}
});

/** Returns the display label for the contribution's review status. */
function statusLabel() {
  if (props.contribution.review?.accomplished === true) {
    return 'erfüllt';
  }
  if (props.contribution.review?.accomplished === false) {
    return 'nicht erfüllt';
  }
  return 'Zu bearbeiten';
}

/** Formats a contribution timestamp as a compact Swiss-localised time. */
function formatEntryTime(timestamp) {
  const date = timestamp == null ? null : new Date(timestamp);
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('de-CH', {hour: '2-digit', minute: '2-digit'}).format(date)
    : '';
}

/** Truncates long contribution text at the next word boundary after 40 characters. */
function truncateText(text) {
  if (text.length <= 40) {
    return text;
  }

  const nextSpace = text.indexOf(' ', 40);
  const endIndex  = nextSpace === -1 ? 40 : nextSpace;
  return `${text.slice(0, endIndex).trimEnd()}...`;
}
</script>

<style scoped lang="scss">
.contribution-card { display: flex; flex-direction: column; overflow: hidden; text-align: left; background: white; border: 1px solid #d1d5db; border-radius: 0.5rem; padding: 0; cursor: pointer; min-width: 0; }
.contribution-card.pending { background: #eff6ff; border: 2px solid #93c5fd; }
.contribution-card.approved { background: #f0fdf4; border: 2px solid #86efac; }
.contribution-card.rejected { background: #fef2f2; border: 2px solid #fca5a5; }
.contribution-card:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
.team-name { padding: 0.75rem 1rem 0.25rem; font-size: 1rem; font-weight: 700; }
.entries { display: flex; flex-direction: column; gap: 0.2rem; padding: 0 1rem 0.75rem; }
.entry { display: flex; align-items: flex-start; gap: 0.5rem; font-size: 0.875rem; line-height: 1.2; }
.entry-time { flex: 0 0 auto; color: #64748b; font-variant-numeric: tabular-nums; }
.entry-content, .entry-content > span { display: block; min-width: 0; }
.text { white-space: pre-wrap; overflow-wrap: anywhere; }
.status-band { display: block; margin-top: auto; padding: 0.4rem 0.75rem; color: white; font-size: 0.875rem; font-weight: 700; text-align: center; }
.pending .status-band { background: #2563eb; }
.approved .status-band { background: #15803d; }
.rejected .status-band { background: #dc2626; }
</style>