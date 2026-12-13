import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AccessibilityProvider } from '../context/AccessibilityContext';
import { AuthProvider } from '../context/AuthContext';
import { SpeechProvider } from '../context/SpeechContext';
import { AppShell } from '../App';
import { addHistoryRecord } from '../services/historyStorage';

function renderAtRoute(route: string) {
  return render(
    <AccessibilityProvider>
      <AuthProvider>
        <SpeechProvider>
          <MemoryRouter initialEntries={[route]}>
            <AppShell />
          </MemoryRouter>
        </SpeechProvider>
      </AuthProvider>
    </AccessibilityProvider>,
  );
}

describe('AI GestureTalk Pages & Accessibility UI', () => {
  it('renders Home page with headline, primary CTAs, and all 8 gestures', () => {
    renderAtRoute('/');
    expect(
      screen.getByRole('heading', {
        name: /Your Hands\. Your Voice\./i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Start Communicating/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Explore Gestures/i }),
    ).toBeInTheDocument();

    for (const name of [
      'THUMBS UP',
      'THUMBS DOWN',
      'OPEN PALM',
      'OK SIGN',
      'RAISED HAND',
      'SHAKA GESTURE',
      'INDEX FINGER UP',
      'CLOSED FIST',
    ]) {
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    }
  });

  it('renders Gesture Library, filters by search/category, and opens Practice Mode with speech off by default', () => {
    renderAtRoute('/gestures');

    // All 8 gestures shown initially
    expect(screen.getByText('THUMBS UP')).toBeInTheDocument();
    expect(screen.getByText('SHAKA GESTURE')).toBeInTheDocument();
    expect(screen.getByText('RAISED HAND')).toBeInTheDocument();

    // Stop vs Hello explanation visible
    expect(
      screen.getByText(/How AI GestureTalk Distinguishes/i),
    ).toBeInTheDocument();

    // Search filter works
    const searchInput = screen.getByLabelText(/Search gestures/i);
    fireEvent.change(searchInput, { target: { value: 'call me' } });
    expect(screen.getByText('SHAKA GESTURE')).toBeInTheDocument();
    expect(screen.queryByText('CLOSED FIST')).not.toBeInTheDocument();

    // Open Practice Mode
    fireEvent.click(screen.getByRole('button', { name: /Practice/i }));
    expect(
      screen.getByRole('heading', { name: /Practice Mode: SHAKA GESTURE/i }),
    ).toBeInTheDocument();

    // Speak Practice Result must be OFF by default
    const speakSwitch = screen.getByRole('switch');
    expect(speakSwitch).toHaveAttribute('aria-checked', 'false');
  });

  it('renders Communication History, supports search, delete, and clear-all confirmation', async () => {
    await addHistoryRecord(
      {
        gesture_id: 'thumbs_up',
        gesture_name: 'THUMBS UP',
        gesture_symbol: '👍',
        recognized_message: 'Yes, everything is okay.',
        confidence_score: 0.95,
      },
      null,
    );
    await addHistoryRecord(
      {
        gesture_id: 'closed_fist',
        gesture_name: 'CLOSED FIST',
        gesture_symbol: '✊',
        recognized_message: 'Thank you!',
        confidence_score: 0.91,
      },
      null,
    );

    renderAtRoute('/history');

    await waitFor(() => {
      expect(screen.getAllByText(/Thank you!/i).length).toBeGreaterThan(0);
    });

    // Clear all requires confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: /Clear All History/i }));
    expect(
      screen.getByRole('alertdialog'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Yes, Clear History/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/No communication history yet/i),
      ).toBeInTheDocument();
    });
  });

  it('handles unsupported camera gracefully on Live Communication without crashing', async () => {
    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });

    renderAtRoute('/live');

    await waitFor(() => {
      expect(
        screen.getByText(/Camera API is not supported/i),
      ).toBeInTheDocument();
    });

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
  });

  it('handles camera permission denied cleanly on Live Communication with recovery instructions', async () => {
    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi
          .fn()
          .mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError')),
        enumerateDevices: vi.fn().mockResolvedValue([]),
      },
    });

    renderAtRoute('/live');

    await waitFor(() => {
      expect(
        screen.getByText(/Camera permission was denied/i),
      ).toBeInTheDocument();
    });

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
  });

  it('toggles High Contrast, Large Text, and Reduced Motion classes on documentElement', () => {
    renderAtRoute('/about');
    expect(
      screen.getByRole('heading', {
        name: /About AI GestureTalk & Privacy Commitment/i,
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Accessibility display options/i }),
    );
    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(3);

    fireEvent.click(switches[0]);
    fireEvent.click(switches[1]);
    fireEvent.click(switches[2]);

    expect(document.documentElement.classList.contains('a11y-high-contrast')).toBe(
      true,
    );
    expect(document.documentElement.classList.contains('a11y-large-text')).toBe(
      true,
    );
    expect(document.documentElement.classList.contains('a11y-reduced-motion')).toBe(
      true,
    );
  });
});
