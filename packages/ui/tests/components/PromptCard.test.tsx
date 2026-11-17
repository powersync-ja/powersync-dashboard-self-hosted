import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PromptCard } from '@/components/PromptCard';

vi.mock('@/lib/clipboard', () => ({ copyToClipboard: vi.fn(async () => undefined) }));

const { copyToClipboard } = await import('@/lib/clipboard');

describe('PromptCard', () => {
  it('copies the prompt, tells the app, and confirms it to the person', async () => {
    const onCopy = vi.fn();
    render(<PromptCard description="Run it in your app repository." prompt="Write uploadData()" onCopy={onCopy} />);

    await userEvent.click(screen.getByRole('button', { name: 'Copy Prompt' }));

    expect(copyToClipboard).toHaveBeenCalledWith('Write uploadData()');
    expect(onCopy).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('copies nothing while disabled', async () => {
    const onCopy = vi.fn();
    render(<PromptCard description="Not yet." prompt="Write uploadData()" onCopy={onCopy} disabled />);

    expect(screen.getByRole('button', { name: 'Copy Prompt' })).toBeDisabled();
    expect(onCopy).not.toHaveBeenCalled();
  });
});
