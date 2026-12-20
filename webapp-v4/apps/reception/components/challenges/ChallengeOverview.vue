<template>
  <section class="overview" aria-label="Challenge-Übersicht">
    <h2>Aufgabe</h2>
    <div v-if="challenge.description" v-html="challenge.description"></div>
    <p v-else>Keine Aufgabe angegeben.</p>
    <table class="challenge-details">
      <tbody>
        <tr>
          <th scope="row">Zeitraum</th>
          <td>{{ challenge.schedule?.start ? formatGameTime(challenge.schedule.start) : '–' }} – {{ challenge.schedule?.end ? formatGameTime(challenge.schedule.end) : '–' }} <span v-if="challenge.schedule?.end">({{ formatTimestampAsAgo(challenge.schedule.end) }})</span></td>
        </tr>
        <tr>
          <th scope="row">Belohnung</th>
          <td>{{ formatReward(challenge.reward) }}</td>
        </tr>
      </tbody>
    </table>
    <div class="proof">
      <h2>Erforderliche Nachweise</h2>
      <ul v-if="proofOptions.length" class="proof-list">
        <li v-for="option in proofOptions" :key="option.label" class="proof-item">
          <i :class="option.icon" aria-hidden="true"></i> {{ option.label }}
        </li>
      </ul>
      <p v-else>Keine Nachweise angegeben.</p>
    </div>
  </section>
</template>

<script setup>
import {computed} from 'vue';
import {formatGameTime, formatTimestampAsAgo} from '../../../../common/lib/formatters';

const props = defineProps({challenge: {type: Object, required: true}});
const proofOptions = computed(() => [
  {key: 'picture', label: 'Foto', icon: 'pi pi-camera'},
  {key: 'video', label: 'Video', icon: 'pi pi-video'},
  {key: 'call', label: 'Anruf', icon: 'pi pi-phone'},
  {key: 'text', label: 'Text', icon: 'pi pi-file-edit'}
].filter(option => props.challenge.proof?.[option.key]));
const formatAmount = value => value == null ? '–' : `${new Intl.NumberFormat('de-CH').format(value)} Fr.`;
const formatReward = reward => !reward ? '–' : reward.min === reward.max
  ? formatAmount(reward.min) : `${formatAmount(reward.min)} – ${formatAmount(reward.max)}`;
</script>

<style scoped lang="scss">
.overview { margin: 1rem 0 1.5rem; }
h2 { font-size: 1.2rem; font-weight: 600; margin: 1rem 0 0.5rem; }
.challenge-details { margin-top: 0.75rem; border-collapse: collapse; }
.challenge-details th { text-align: left; padding-right: 1rem; vertical-align: top; }
.challenge-details th, .challenge-details td { padding-top: 0.25rem; padding-bottom: 0.25rem; }
.proof-list { display: flex; flex-wrap: wrap; gap: 0.5rem; padding: 0; margin: 0; list-style: none; }
.proof-item { background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; border-radius: 0.5rem; padding: 0.4rem 0.7rem; }
.proof-item i { margin-right: 0.25rem; }
</style>