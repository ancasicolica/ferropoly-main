<!---
  The text form for submitting a text
  Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
  Created: 12.12.2026
-->
<template>
  <section v-if="challenge.proof.text" class="challenge-texts">
    <h3>Textnachweis einreichen</h3>
    <form v-if="gameplayStore.gameActive" class="challenge-text-form" @submit.prevent="$emit('submit')">
      <Textarea
          :id="`challenge-text-${challenge._id}`"
          :value="modelValue"
          rows="4"
          placeholder="Füge hier deinen Text ein..."
          :disabled="isSubmitting"
          required
          @input="$emit('update:modelValue', $event.target.value)" />
      <Button type="submit" :disabled="isSubmitting || !inputTextLongEnough">
        {{ isSubmitting ? 'Wird übermittelt...' : 'Text übermitteln' }}
      </Button>
      <p v-if="error" class="contribution-error" role="alert">{{ error }}</p>
    </form>
    <p v-else>Textnachweise können nur während dem Spiel übermittelt werden.</p>
  </section>
</template>

<script setup>
import Button from 'primevue/button';
import Textarea from 'primevue/textarea';
import {useGameplayStore} from '../../../../lib/store/GameplayStore';
import {computed} from 'vue';

const props = defineProps({
  challenge:    {
    type:     Object,
    required: true
  },
  modelValue:   {
    type:    String,
    default: ''
  },
  isSubmitting: {
    type:    Boolean,
    default: false
  },
  error:        {
    type:    String,
    default: ''
  }
});

defineEmits(['submit', 'update:modelValue']);

const gameplayStore = useGameplayStore();

const inputTextLongEnough = computed(()=> {
  return props.modelValue && props.modelValue.length > 4;
})
</script>

<style scoped lang="scss">
.challenge-texts {
  margin-top: 1.5rem;
}

.challenge-text-form {
  display: grid;
  gap: 0.5rem;

  textarea {
    box-sizing: border-box;
    width: 100%;
    padding: 0.5rem;
    border: 1px solid #cbd5e1;
    border-radius: 0.25rem;
    font: inherit;
  }

  :deep(.p-button) {
    width: 100%;
    justify-content: center;
  }
}

.contribution-error {
  color: #b91c1c;
}
</style>
