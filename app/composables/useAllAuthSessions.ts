export default function () {
  const authChange = useAuthChange()
  const API_BASE_URL = ALLAUTH_AUTH_URL
  async function getSessions() {
    return $api(`${API_BASE_URL}/sessions`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function deleteSession(body: AllAuthRequestEndSessions) {
    return $api(`${API_BASE_URL}/sessions`, {
      method: 'DELETE',
      body,
      ...authChange(),
    })
  }

  return {
    getSessions,
    deleteSession,
  }
}
