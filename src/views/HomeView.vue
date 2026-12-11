<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { api } from "../api.js";

const router = useRouter();
const posts = ref([]);
const loading = ref(true);
const error = ref("");
const busy = ref(false);
const formatter = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

async function loadPosts() {
  loading.value = true;
  error.value = "";
  try {
    posts.value = await api("/posts");
  } catch (failure) {
    if (failure.status === 401) await router.replace({ name: "login" });
    else error.value = failure.message;
  } finally {
    loading.value = false;
  }
}

async function changeFeed(logout) {
  if (busy.value) return;
  if (!logout && !window.confirm("Delete all posts from the shared feed?")) return;
  busy.value = true;
  error.value = "";
  try {
    if (logout) {
      await api("/auth/logout", { method: "POST" });
      await router.replace({ name: "login" });
    } else {
      await api("/posts", { method: "DELETE" });
      await loadPosts();
    }
  } catch (failure) {
    if (failure.status === 401) await router.replace({ name: "login" });
    else error.value = failure.message;
  } finally {
    busy.value = false;
  }
}

onMounted(loadPosts);
</script>

<template>
  <section class="feed-layout" aria-labelledby="feed-title">
    <aside class="side-panel" aria-hidden="true"></aside>
    <div class="feed">
      <div class="feed-header">
        <h1 id="feed-title">Posts</h1>
        <button class="secondary" :disabled="busy" @click="changeFeed(true)">Log out</button>
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="loading" role="status">Loading posts…</p>
      <ul v-else-if="posts.length" class="post-list">
        <li v-for="post in posts" :key="post.id">
          <RouterLink class="post-card" :to="{ name: 'post', params: { id: post.id } }">
            <time :datetime="post.created_at">{{ formatter.format(new Date(post.created_at)) }}</time>
            <p>{{ post.body }}</p>
          </RouterLink>
        </li>
      </ul>
      <p v-else-if="!error" class="empty">No posts yet.</p>
      <div class="actions spread">
        <RouterLink class="button" :to="{ name: 'add-post' }">Add post</RouterLink>
        <button class="danger" :disabled="busy || loading" @click="changeFeed(false)">Delete all</button>
      </div>
    </div>
    <aside class="side-panel" aria-hidden="true"></aside>
  </section>
</template>
