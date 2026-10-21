import axios from 'axios'
import { useAuth0 } from '@auth0/auth0-vue'

export function useApi() {
    const { getAccessTokenSilently } = useAuth0()

    const registerBeneficiary = async (payload) => {
        const token = await getAccessTokenSilently()

        return axios.post('http://localhost:3000/api/beneficiaries/register', payload, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
    }

    const submitFeedback = async (payload) => {
        const token = await getAccessTokenSilently()

        return axios.post('http://localhost:3000/api/ml/feedback', payload, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
    }

    return { registerBeneficiary, submitFeedback }
}