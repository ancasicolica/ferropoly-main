import {ref, toValue} from 'vue';
import {useChallengesStore} from '../../../../common/store/challengesStore';

/** Loads challenge contributions, refreshes related pictures, and exposes loading state to Reception views. */
export function useChallengeContributions(gameId, picBucketStore, options = {}) {
  const {
    canLoad = () => true,
    clearOnLoad = true,
    onLoadStart = () => {},
    onLoaded = () => {},
    skipWhileLoading = false,
  } = options;
  const challengesStore = useChallengesStore();
  const contributions = ref([]);
  const loading = ref(false);
  const loadError = ref('');
  let loadSequence = 0;

  async function loadContributions() {
    if (skipWhileLoading && loading.value) return;

    const sequence = ++loadSequence;
    if (clearOnLoad) contributions.value = [];
    onLoadStart();
    loadError.value = '';

    const currentGameId = toValue(gameId);
    if (!currentGameId || !canLoad()) {
      loading.value = false;
      return;
    }

    loading.value = true;
    try {
      const loadedContributions = await challengesStore.loadContributions();
      await picBucketStore.fetchPictures({gameId: currentGameId});
      if (sequence === loadSequence) {
        contributions.value = loadedContributions;
        onLoaded(loadedContributions);
      }
    } catch (error) {
      console.error(error);
      if (sequence === loadSequence) loadError.value = 'Die Beiträge konnten nicht geladen werden.';
    } finally {
      if (sequence === loadSequence) loading.value = false;
    }
  }

  return {contributions, loading, loadError, loadContributions};
}