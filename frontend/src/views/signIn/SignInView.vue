<script lang="ts" setup>
import {onMounted, ref} from "vue";
import {hasToken} from "@/api/users.js";
import ProgressIndicator from "@/components/ui/progressIndicator.vue";
import TermBG from "@/components/termui/TermBG.vue";
import TermButton from "@/components/termui/TermButton.vue";
import TermInput from "@/components/termui/TermInput.vue";
import TermWindow from "@/components/termui/TermWindow.vue";
import {useRouter} from "vue-router";
import {isOidcDestination, loginDestination, submitLogin} from "@/api/authentik.ts";

const router = useRouter();

const username = ref("");
const password = ref("");
const errorMessage = ref("");
const pending = ref(false);

onMounted(async () => {
  const next = loginDestination(router.currentRoute.value.query.next?.toString());
  // An OIDC request sent here for login needs an Authentik session, not a site token.
  if (!isOidcDestination(next) && await hasToken()) window.location.replace(next);
});

async function submit(event: Event) {
  event.preventDefault();
  if (pending.value) return;
  pending.value = true;
  errorMessage.value = "";
  try {
    let response = await submitLogin(username.value, password.value);
    if (response) return;
    errorMessage.value = "Неверное имя пользователя или пароль";
  }
  catch (error) {
    console.error(error);
    errorMessage.value = "Не удалось завершить вход. Попробуйте ещё раз.";
  }
  pending.value = false;
}
</script>

<template>
  <main>
    <TermWindow class="form" prompt="root@inf54:~# ./login.sh">
      <template #header>
        Добро пожаловать. Вход
      </template>

      <TermInput label="root@inf54:~# username:" mLabel="> username:" placeholder="Имя пользователя" noBreak v-model="username"/>
      <TermInput label="root@inf54:~# password:" mLabel="> password:" placeholder="Пароль" password noBreak v-model="password"/>
      <p class="error" v-if="errorMessage">{{ errorMessage }}</p>
      <TermButton @click="submit" :disabled="pending">Войти</TermButton>
      <p>Нет аккаунта? <RouterLink class="highlight" :to="{path: '/registration', query: {next: router.currentRoute.value.query.next?.toString()}}">Регистрация</RouterLink></p>
      <p><RouterLink class="highlight" to="/recovery">Забыли пароль?</RouterLink></p>
    </TermWindow>
    <ProgressIndicator v-if="pending"/>
    <TermBG/>
  </main>
</template>

<style scoped>
.error {
  color: red;
}

p {
  margin: 0;
}

:global(.dark) {
  .highlight {
    color: #95EAA7FF;
    text-shadow: 0 0 5px #95EAA7FF;
  }
}

.form {
  width: calc(min(600px, 98vw));
}

main {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 20px;
}
</style>
