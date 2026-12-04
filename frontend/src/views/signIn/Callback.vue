<script setup lang="ts">
import {onMounted, ref} from "vue";
import {signIn} from "@/api/users.ts";
import {loginDestination, OIDC_LOGIN_KEY} from "@/api/authentik.ts";
import TermBG from "@/components/termui/TermBG.vue";
import TermWindow from "@/components/termui/TermWindow.vue";

const failed = ref(false);
const retryNext = ref<string>();

onMounted(async () => {
  const params = new URLSearchParams(window.location.search);
  try {
    const login = JSON.parse(sessionStorage.getItem(OIDC_LOGIN_KEY) ?? "null");
    const state = params.get("state");
    if (state && state === login?.state) {
      sessionStorage.removeItem(OIDC_LOGIN_KEY);
      const next = loginDestination(login.next);
      retryNext.value = next.href;
      const code = params.get("code");
      if (code && await signIn(code)) {
        localStorage.removeItem("token");
        window.location.replace(next);
        return;
      }
    }
  } catch (error) {
    console.error(error);
  }
  failed.value = true;
});
</script>

<template>
  <main>
    <TermWindow v-if="failed">
      <p>Не удалось завершить вход.</p>
      <RouterLink :to="{path: '/sign-in', query: {next: retryNext}}">Повторить вход</RouterLink>
    </TermWindow>
    <TermBG/>
  </main>
</template>
