/**
 * Store for the main seelctor module
 * Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
 * Created: 11.10.2025
 **/

import {defineStore} from 'pinia'
import axios from 'axios'
import get from 'lodash/get'
import FerropolyApiError from '../../../lib/FerropolyApiError';

export const useMainGameSelectorStore = defineStore('MainGameSelector', {
  state:   () => ({
    menuBarElements: [],
    adminGameplays:  [], // the ones as admin
    playerGameplays: [], // the ones as player
    userName:        '',
    apiError:        null
  }),
  getters: {
    
  },
  actions: {
    /**
     * Read the data for the Game selector
     * @return {Promise<void>}
     */
    async fetchData() {
      try {
        this.apiError = null;
        const resp    = await axios.get('/gameplays')
        console.log('Game Data fetched', resp.data);
        this.adminGameplays  = get(resp, 'data.gameplays', []);
        this.playerGameplays = get(resp, 'data.games', []);

        for (let gp of this.adminGameplays) {
          gp.scheduling.gameDate = new Date(gp.scheduling.gameDate);
          gp.scheduling.deleteTs = new Date(gp.scheduling.deleteTs);
        }

        const userResp = await axios.get('/userInfo');
        console.log('User Data fetched', userResp.data);
        const p       = userResp.data.info.personalData;
        this.userName = `${p.forename} ${p.surname}`;
      }
      catch (err) {
        this.apiError = new FerropolyApiError(err);
      }

    }
  }
})
