import { createRouter, createWebHashHistory } from "vue-router";
import { api } from "../api.js";
import HomeView from "../views/HomeView.vue";
import AuthView from "../views/AuthView.vue";
import ContactsView from "../views/ContactsView.vue";
import PostView from "../views/PostView.vue";

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", name: "home", component: HomeView, meta: { requiresAuth: true } },
    { path: "/contacts", name: "contacts", component: ContactsView },
    { path: "/signup", name: "signup", component: AuthView, props: { signup: true } },
    { path: "/login", name: "login", component: AuthView },
    { path: "/posts/new", name: "add-post", component: PostView, meta: { requiresAuth: true } },
    { path: "/posts/:id", name: "post", component: PostView, props: true, meta: { requiresAuth: true } },
    { path: "/:pathMatch(.*)*", redirect: { name: "home" } },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth) return;
  try {
    await api("/auth/session");
  } catch (error) {
    return {
      name: "login",
      query: error.status === 401 ? {} : { unavailable: "1" },
    };
  }
});

export default router;
