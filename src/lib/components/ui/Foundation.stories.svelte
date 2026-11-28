<script module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'Foundation/Rows'
	});
</script>

<script lang="ts">
	import UpdateRow from './UpdateRow.svelte';
	import ListRow from './ListRow.svelte';
	import EmptyState from './EmptyState.svelte';
	import Chip from './Chip.svelte';
	import Toast from './Toast.svelte';
</script>

<Story name="Update row" asChild>
	<UpdateRow pitch="Corneria II playable" meta="Today" href="/projects/1" />
</Story>

<Story name="List row" asChild>
	<ListRow title="Bean Theory" sub="Live · till 4:00" href="/places/1" />
</Story>

<Story name="Empty" asChild>
	<EmptyState title="Nothing recent nearby" body="Projects around here show up first." actionHref="/projects" actionLabel="Browse projects" />
</Story>

<Story name="Chips" asChild>
	<span class="chips"><Chip label="Top" on={true} /><Chip label="Browse" /></span>
</Story>

<Story name="Toast" asChild>
	<Toast message="Update posted" />
</Story>
