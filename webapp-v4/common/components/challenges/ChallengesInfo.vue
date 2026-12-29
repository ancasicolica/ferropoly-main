<!---
  Challenge information page for the Ferropoly Editor
  Copyright (c) 2026 Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 28.12.2026
-->

<template>
  <section class="challenges-info">
    <h1>Challenge-Informationen</h1>
    <section aria-labelledby="challenge-introduction">
      <h2 id="challenge-introduction">Was sind Challenges?</h2>
      <p>
        Challenges sind zusätzliche Aufgaben, die Teams während des Spiels lösen können. Sie bringen Abwechslung ins
        Spiel und belohnen Beobachtung, Kreativität und gemeinsames Knobeln.
      </p>
      <details>
        <summary>Ideen und Vorschläge für Challenges</summary>
        <ul>
          <li>Ein bestimmtes Detail an einem Bahnhof oder Ort finden und fotografieren.</li>
          <li>Ein Foto einreichen, welches ein Teammitglied auf dem Führersitz eines Postautos oder Lokomotive zeigt.</li>
          <li>Die Durchsage in einem Zug oder Postauto machen und den Beleg als Film hochladen.</li>
          <li>Für gemütliche Gruppen einen Bonus, wenn sie ein Gruppenfoto aus einem Kaffee oder aus dem Stadtzentrum senden.</li>
        </ul>
      </details>
    </section>

    <section aria-labelledby="challenge-reward-guidance">
      <h2 id="challenge-reward-guidance">Empfehlung zur Belohnung</h2>
      <p>
        Challenges sollen den Kauf von Orten nicht konkurrenzieren, sondern das Spiel ergänzen. Als Richtwert empfehlen
        wir, pro Spielrunde und Team insgesamt etwa die Miete des teuersten Orts mit Hotel auszuschütten. Damit nicht
        alle Gruppen immer gleich viel einnehmen, kann für jede Challenge ein Bereich für die Belohnung festgelegt werden.
        Als Spielleiter*in musst Du jedoch begründen können, wenn ein Team nicht die volle Belohnung erhält!
      </p>
    </section>

    <section aria-labelledby="challenge-statistics">
      <h2 id="challenge-statistics">Kennzahlen</h2>
      <table>
        <tbody>
          <tr v-for="row in informationRows" :key="row.label">
            <th scope="row">{{ row.label }}</th>
            <td :class="row.colorClass">{{ row.value }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </section>
</template>

<script setup>
import {computed} from 'vue';
import {calculateChallengeInfoMetrics} from '../../lib/challengesInfoMetrics';
import {formatPrice} from '../../lib/formatters';

const props = defineProps({
  challenges: {type: Array, default: () => []},
  gameParams: {type: Object, default: () => ({})},
  scheduling: {type: Object, default: () => ({})},
  pricelist: {type: Array, default: () => []},
  gameplayLoaded: {type: Boolean, default: false}
});

const metrics = computed(() => calculateChallengeInfoMetrics({
  challenges: props.challenges,
  gameParams: props.gameParams,
  scheduling: props.scheduling,
  pricelist: props.pricelist,
  gameplayLoaded: props.gameplayLoaded
}));

/** Formats a monetary amount with Swiss number grouping and its currency. */
function formatCurrency(value) {
  return value === null ? '–' : `${formatPrice(value)} CHF`;
}

const informationRows = computed(() => [
  {label: 'Anzahl Challenges', value: formatPrice(metrics.value.challengeCount)},
  {label: 'Anzahl Spielrunden', value: metrics.value.gameRounds === null ? '–' : formatPrice(metrics.value.gameRounds)},
  {
    label: 'Maximal möglicher Gewinn mit Challenges für ein Team über das ganze Spiel',
    value: formatCurrency(metrics.value.maximumReward)
  },
  {
    label: 'Durchschnittlich möglicher Gewinn pro Spielrunde',
    value: formatCurrency(metrics.value.averageRewardPerRound),
    colorClass: metrics.value.averageRewardColor ? `average-reward--${metrics.value.averageRewardColor}` : null
  },
  {label: 'Referenz: Hotelmiete des teuersten Orts', value: formatCurrency(metrics.value.highestHotelRent)}
]);
</script>

<style scoped lang="scss">
.challenges-info {
  padding: 1rem;
}

h1, h2 {
  margin-top: 0;
}

section + section {
  margin-top: 1.5rem;
}

details {
  margin-top: 0.75rem;
}

summary {
  cursor: pointer;
  font-weight: 600;
}

table {
  border-collapse: collapse;
  width: 100%;
}

th, td {
  border-bottom: 1px solid #d1d5db;
  padding: 0.6rem;
  text-align: left;
}

th {
  font-weight: 600;
}

.average-reward--orange {
  color: #c2410c;
  font-weight: 600;
}

.average-reward--red {
  color: #b91c1c;
  font-weight: 600;
}

.average-reward--green {
  color: #15803d;
  font-weight: 600;
}
</style>
