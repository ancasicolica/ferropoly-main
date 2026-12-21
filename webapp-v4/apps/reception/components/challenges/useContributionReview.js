/**
 * Composable for revies
 *
 * Created by kc on 21.12.26.
 */
import {ref} from 'vue';
import axios from 'axios';
import {getAuthToken} from '../../../../common/adapters/authToken';

/**
 * Composable for saving a review
 * @param challengesStore
 * @param selectedContribution
 * @param onSaved
 * @return {{saving: Ref<UnwrapRef<boolean>, UnwrapRef<boolean> | boolean>, saveError: Ref<UnwrapRef<string>, UnwrapRef<string> | string>, saveReview: (function(*): Promise<void>)|*}}
 */
export function useContributionReview(challengesStore, selectedContribution, onSaved) {
  const saving = ref(false);
  const saveError = ref('');

  async function saveReview(review) {
    if (saving.value || !selectedContribution.value) return;
    const contribution = selectedContribution.value;
    saving.value = true;
    saveError.value = '';
    try {
      const authToken = await getAuthToken();
      const gameId = encodeURIComponent(challengesStore.gameId);
      const challengeId = encodeURIComponent(contribution.challengeId);
      const teamId = encodeURIComponent(contribution.teamId);
      const response = await axios.post(`/challengeContribute/${gameId}/${challengeId}/${teamId}/review`, {authToken, ...review});
      Object.assign(contribution, response.data);
      const stored = challengesStore.challenges?.find(item => item._id === contribution.challengeId)?.contributions?.find(item => item._id === contribution._id);
      if (stored && stored !== contribution) Object.assign(stored, response.data);
      onSaved();
    } catch (error) {
      console.error(error);
      saveError.value = 'Die Bewertung konnte nicht gespeichert werden. Bitte erneut versuchen.';
    } finally {
      saving.value = false;
    }
  }

  return {saving, saveError, saveReview};
}
