// @vitest-environment jsdom
import { cleanup, render, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Turnstile } from '../Turnstile';
import type { TurnstileApi } from '../turnstile-loader';

type Options = Parameters<TurnstileApi['render']>[1];

function installTurnstile() {
  let next = 0;
  const widgets: Options[] = [];
  const api = {
    render: vi.fn((_el: HTMLElement, options: Options) => {
      widgets.push(options);
      return `w${next++}`;
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  window.turnstile = api;
  return { api, widgets };
}

afterEach(() => {
  cleanup();
  window.turnstile = undefined;
});

describe('Turnstile', () => {
  describe('happy paths', () => {
    it('renders the widget and passes the token on', async () => {
      const { api, widgets } = installTurnstile();
      const onToken = vi.fn();
      render(<Turnstile siteKey="site" onToken={onToken} resetCount={0} />);
      await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
      widgets[0]?.callback('token-1');
      expect(onToken).toHaveBeenCalledWith('token-1');
      expect(api.render.mock.calls[0]?.[1].sitekey).toBe('site');
    });

    it('resets the widget and clears the token when resetCount grows', async () => {
      const { api } = installTurnstile();
      const onToken = vi.fn();
      const view = render(<Turnstile siteKey="site" onToken={onToken} resetCount={0} />);
      await waitFor(() => expect(api.render).toHaveBeenCalled());
      view.rerender(<Turnstile siteKey="site" onToken={onToken} resetCount={1} />);
      expect(api.reset).toHaveBeenCalledWith('w0');
      expect(onToken).toHaveBeenCalledWith(null);
    });
  });

  describe('edge cases', () => {
    it('keeps one widget under StrictMode and removes it on unmount', async () => {
      const { api } = installTurnstile();
      const view = render(
        <StrictMode>
          <Turnstile siteKey="site" onToken={() => {}} resetCount={0} />
        </StrictMode>,
      );
      await waitFor(() => expect(api.render).toHaveBeenCalled());
      // Effects run twice in development: the first widget must be removed, not left behind.
      expect(api.render.mock.calls.length - api.remove.mock.calls.length).toBe(1);
      view.unmount();
      expect(api.remove.mock.calls.length).toBe(api.render.mock.calls.length);
    });

    it('clears the token when it expires or errors', async () => {
      const { api, widgets } = installTurnstile();
      const onToken = vi.fn();
      render(<Turnstile siteKey="site" onToken={onToken} resetCount={0} />);
      await waitFor(() => expect(api.render).toHaveBeenCalled());
      widgets[0]?.['expired-callback']();
      widgets[0]?.['error-callback']();
      expect(onToken).toHaveBeenCalledTimes(2);
      expect(onToken).toHaveBeenLastCalledWith(null);
    });
  });

  describe('error cases', () => {
    it('does not reset before the widget has rendered', () => {
      const { api } = installTurnstile();
      const view = render(<Turnstile siteKey="site" onToken={() => {}} resetCount={0} />);
      view.rerender(<Turnstile siteKey="site" onToken={() => {}} resetCount={1} />);
      expect(api.reset).not.toHaveBeenCalled();
    });
  });
});
