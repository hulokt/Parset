import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { THEME_KEY } from '../app/theme';
import { brand } from './brand';
import BrandLogo from './BrandLogo';

afterEach(() => { delete document.documentElement.dataset.theme; });

it('switches wordmarks with the app theme and respects an explicit color', () => {
  document.documentElement.dataset.theme = 'light';
  const { rerender } = render(<BrandLogo />);
  const logo = screen.getByRole('img', { name: 'Parset' });
  expect(logo).toHaveAttribute('src', brand.smallLogos.black);
  act(() => {
    document.documentElement.dataset.theme = 'dark';
    window.dispatchEvent(new CustomEvent(THEME_KEY));
  });
  expect(logo).toHaveAttribute('src', brand.smallLogos.white);
  rerender(<BrandLogo variant="blue" />);
  expect(logo).toHaveAttribute('src', brand.smallLogos.blue);
});

it('keeps the square mark inside an already labelled sidebar button', () => {
  render(<button aria-label={brand.homeLabel}><BrandLogo decorative mark width={26} /></button>);
  const image = screen.getByRole('button', { name: 'Parset home' }).querySelector('img');
  expect(image).toHaveAttribute('src', brand.marks.black);
  expect(image).toHaveAttribute('alt', '');
});
