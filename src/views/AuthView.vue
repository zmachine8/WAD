<script setup>
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { api } from "../api.js";

const props = defineProps({ signup: Boolean });
const route = useRoute();
const router = useRouter();
const email = ref("");
const password = ref("");
const error = ref(route.query.unavailable ? "The API is unavailable. Check that the server is running." : "");
const busy = ref(false);

async function submit() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await api(props.signup ? "/auth/signup" : "/auth/login", {
      method: "POST",
      data: { email: email.value, password: password.value },
    });
    await router.replace({ name: "home" });
  } catch (failure) {
    error.value = failure.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="auth-title">
    <h1 id="auth-title">{{ signup ? "Sign up" : "Log in" }}</h1>
    <form @submit.prevent="submit">
      <div class="field">
        <label for="email">Email</label>
        <input id="email" v-model.trim="email" type="email" autocomplete="username" maxlength="254" required />
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input id="password" v-model="password" type="password"
          :autocomplete="signup ? 'new-password' : 'current-password'"
          :minlength="signup ? 8 : undefined" required />
      </div>
      <p v-if="signup" class="hint">Use at least 8 characters and at most 72 UTF-8 bytes.</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="actions centered">
        <button type="submit" :disabled="busy">{{ signup ? "Sign up" : "Log in" }}</button>
        <span>or</span>
        <RouterLink class="button secondary" :to="{ name: signup ? 'login' : 'signup' }">
          {{ signup ? "Log in" : "Sign up" }}
        </RouterLink>
      </div>
    </form>
  </section>
</template>
