import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CreateProjectModal from './CreateProjectModal.svelte';

describe('CreateProjectModal.svelte', () => {
	it('renders modal when show is true', async () => {
		render(CreateProjectModal, { show: true });

		const heading = page.getByRole('heading', { level: 3 });
		await expect.element(heading).toBeInTheDocument();
		await expect.element(heading).toHaveTextContent('New Project');
	});

	it('renders project name input and both access mode options', async () => {
		render(CreateProjectModal, { show: true });

		const input = page.getByPlaceholder('e.g. Neon Drift Prototype');
		await expect.element(input).toBeInTheDocument();

		const keyGatedOption = page.getByText('Key-gated');
		const publicOption = page.getByText('Public link');
		await expect.element(keyGatedOption).toBeInTheDocument();
		await expect.element(publicOption).toBeInTheDocument();
	});
});
