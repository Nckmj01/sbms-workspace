import { createApp } from 'vue'
import { createAuth0 } from '@auth0/auth0-vue';
import App from './App.vue'
import router from './router'

import { library } from '@fortawesome/fontawesome-svg-core'
import { faHouse, faUserPlus, faCopy, faChartColumn, faMagnifyingGlass, faBell, faArrowRightFromBracket } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'

library.add(faHouse, faUserPlus, faCopy, faChartColumn, faMagnifyingGlass, faBell, faArrowRightFromBracket)

const app = createApp(App)
app.component('font-awesome-icon', FontAwesomeIcon)
app.use(router)
app.use(
    createAuth0({
        domain: "dev-pontlaifk12m6bqz.us.auth0.com",
        clientId: "koMqrpNIKDOjCeFIg7bdUNM3fYRVidIV",
        authorizationParams: {
            redirect_uri: window.location.origin,
            audience: "http://localhost:3000"
        }
    })
);
app.mount('#app')
