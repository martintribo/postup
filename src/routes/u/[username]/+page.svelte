<script lang="ts">
	import ProfileScreen from '$lib/components/inbox/ProfileScreen.svelte';
	let { data } = $props();
</script>

<ProfileScreen profile={data.profile} isMe={data.isMe} requests={data.requests} signedIn={data.signedIn} following={data.following} />
