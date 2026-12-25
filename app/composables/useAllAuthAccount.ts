export default function () {
  const authChange = useAuthChange()
  const API_ACCOUNT_BASE_URL = ALLAUTH_ACCOUNT_URL
  async function getUserAccount(id: number) {
    return $api(`/api/user/account/${id}`, {
      method: 'GET',
      headers: useRequestHeaders(),
    })
  }

  async function getEmailAddresses() {
    return $api(`${API_ACCOUNT_BASE_URL}/email`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function addEmailAddress(body: AllAuthRequestEmail) {
    return $api(`${API_ACCOUNT_BASE_URL}/email`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function requestEmailVerification(body: AllAuthRequestEmail) {
    return $api(`${API_ACCOUNT_BASE_URL}/email`, {
      method: 'PUT',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function changePrimaryEmailAddress(body: AllAuthRequestMarkPrimaryEmail) {
    return $api(`${API_ACCOUNT_BASE_URL}/email`, {
      method: 'PATCH',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function removeEmailAddress(body: AllAuthRequestEmail) {
    return $api(`${API_ACCOUNT_BASE_URL}/email`, {
      method: 'DELETE',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function changePassword(body: AllAuthRequestChangePassword) {
    return $api(`${API_ACCOUNT_BASE_URL}/password/change`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function connectedThirdPartyProviderAccounts() {
    return $api(`${API_ACCOUNT_BASE_URL}/providers`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function disconnectThirdPartyProviderAccount(body: AllAuthRequestProviderAccount) {
    return $api(`${API_ACCOUNT_BASE_URL}/providers`, {
      method: 'DELETE',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function getAuthenticators() {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function totpAuthenticatorStatus() {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators/totp/svg`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function activateTotp(body: AllAuthRequestSetupTotp) {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators/totp`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function deactivateTotp() {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators/totp`, {
      method: 'DELETE',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function getRecoveryCodes() {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators/recovery-codes`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function generateRecoveryCodes() {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators/recovery-codes`, {
      method: 'POST',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function getWebAuthnCreateOptions(passwordless: boolean) {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators/webauthn`, {
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        passwordless,
      },
      ...authChange(),
    })
  }

  async function addWebAuthnCredential(body: AllAuthRequestAddWebAuthnAuthenticator) {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators/webauthn`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function deleteWebAuthnCredential(body: AllAuthRequestDeleteWebAuthn) {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators/webauthn`, {
      method: 'DELETE',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function updateWebAuthnCredential(body: AllAuthRequestUpdateWebAuthn) {
    return $api(`${API_ACCOUNT_BASE_URL}/authenticators/webauthn`, {
      method: 'PUT',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  return {
    getUserAccount,
    getEmailAddresses,
    addEmailAddress,
    requestEmailVerification,
    changePrimaryEmailAddress,
    removeEmailAddress,
    changePassword,
    connectedThirdPartyProviderAccounts,
    disconnectThirdPartyProviderAccount,
    getAuthenticators,
    totpAuthenticatorStatus,
    activateTotp,
    deactivateTotp,
    getRecoveryCodes,
    generateRecoveryCodes,
    getWebAuthnCreateOptions,
    addWebAuthnCredential,
    deleteWebAuthnCredential,
    updateWebAuthnCredential,
  }
}
