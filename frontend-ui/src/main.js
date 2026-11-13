import { createApp } from 'vue'
import { createAuth0 } from '@auth0/auth0-vue';
import App from './App.vue'
import router from './router'

import { library } from '@fortawesome/fontawesome-svg-core'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { 
  faHouse, 
  faUserPlus, 
  faCopy, 
  faChartColumn, 
  faGear, 
  faMagnifyingGlass, 
  faBell, 
  faArrowRightFromBracket,
  faChevronLeft,
  faChevronRight,
  faSun,
  faMoon,
  faAddressBook,
  faBuildingColumns,
  faMap,
  faExclamationTriangle,
  faLocationDot,
  faCheckCircle,
  faHandHoldingDollar,
  faUser,
  faCircleInfo,
  faArrowLeft,
  faArrowUpRightFromSquare,
  faArrowRight,
  faLink,
  faHandHoldingHeart,
  faShieldHalved,
  faClock,
  faUserCheck
} from '@fortawesome/free-solid-svg-icons'

library.add(
  faHouse, 
  faUserPlus, 
  faCopy, 
  faChartColumn, 
  faGear, 
  faMagnifyingGlass, 
  faBell, 
  faArrowRightFromBracket,
  faChevronLeft,
  faChevronRight,
  faSun,
  faMoon,
  faAddressBook,
  faBuildingColumns,
  faMap,
  faExclamationTriangle,
  faLocationDot,
  faCheckCircle,
  faHandHoldingDollar,
  faUser,
  faCircleInfo,
  faArrowLeft,
  faArrowUpRightFromSquare,
  faArrowRight,
  faLink,
  faHandHoldingHeart,
  faShieldHalved,
  faClock,
  faUserCheck
)

const app = createApp(App)
app.component('font-awesome-icon', FontAwesomeIcon)
app.use(router)

app.use(
  createAuth0({
    domain: import.meta.env.VITE_AUTH0_DOMAIN || "dev-pontlaifk12m6bqz.us.auth0.com",
    clientId: import.meta.env.VITE_AUTH0_CLIENT_ID || "koMqrpNIKDOjCeFIg7bdUNM3fYRVidIV",
    authorizationParams: {
      redirect_uri: window.location.origin,
      audience: import.meta.env.VITE_AUTH0_AUDIENCE || "http://localhost:3000"
    },
    cacheLocation: 'localstorage',
    useRefreshTokens: true,
    onRedirectCallback: (appState) => {
      const target = appState && appState.targetUrl ? appState.targetUrl : '/beneficiaries'
      if (window.location.pathname !== target) {
        router.push(target)
      }
    }
  })
)

app.mount('#app')
