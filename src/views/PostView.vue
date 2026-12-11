<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { api } from "../api.js";

const props = defineProps({ id: String });
const router = useRouter();
const body = ref("");
const loading = ref(Boolean(props.id));
const ready = ref(!props.id);
const busy = ref(false);
const error = ref("");

async function handleError(failure) {
  if (failure.status === 401) await router.replace({ name: "login" });
  else if (failure.status === 404) {
    ready.value = false;
    error.value = failure.message;
  } else error.value = failure.message;
}

onMounted(async () => {
  if (!props.id) return;
  try {
    const post = await api(`/posts/${encodeURIComponent(props.id)}`);
    body.value = post.body;
    ready.value = true;
  } catch (failure) {
    await handleError(failure);
  } finally {
    loading.value = false;
  }
});

async function submit(method) {
  if (busy.value) return;
  if (method === "DELETE" && !window.confirm("Delete this post?")) return;
  busy.value = true;
  error.value = "";
  try {
    await api(props.id ? `/posts/${encodeURIComponent(props.id)}` : "/posts", {
      method,
      data: method === "DELETE" ? undefined : { body: body.value },
    });
    await router.push({ name: "home" });
  } catch (failure) {
    await handleError(failure);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="post-title">
    <h1 id="post-title">{{ id ? "A post" : "Add post" }}</h1>
    <p v-if="loading" role="status">Loading post…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <form v-if="ready" @submit.prevent="submit(id ? 'PUT' : 'POST')">
      <div class="field">
        <label for="body">Body</label>
        <textarea id="body" v-model="body" rows="5" maxlength="2000" required />
      </div>
      <div class="actions centered">
        <button type="submit" :disabled="busy || !body.trim()">{{ id ? "Update" : "Add" }}</button>
        <button v-if="id" class="danger" type="button" :disabled="busy" @click="submit('DELETE')">Delete</button>
      </div>
    </form>
    <RouterLink v-else-if="!loading" :to="{ name: 'home' }">Back to posts</RouterLink>
  </section>
</template>
