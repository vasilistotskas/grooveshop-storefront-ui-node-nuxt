<script lang="ts" setup>
/**
 * The `avatar` element: a `UAvatar` with the settings its part has over the
 * look it is given. The picture is drawn by `ImgWithFallback`, which serves
 * a store's media through Media Stream as every other picture of a page is
 * (Nuxt UI's own image component would send it through IPX, which serves the
 * app's `public/` folder only).
 */
const props = defineProps<{
  part: AvatarElementProps | undefined
  look: AvatarElementLook
}>()

const read = useAvatarElement()
const avatar = computed(() => read(props.part, props.look))
const picture = { img: resolveComponent('ImgWithFallback') }
</script>

<template>
  <UAvatar
    v-if="avatar"
    v-bind="avatar.mark"
    :as="picture"
    :src="avatar.src"
    :alt="avatar.alt"
    :icon="avatar.icon"
    :text="avatar.text"
    :color="avatar.color"
    :size="avatar.size"
  />
</template>
