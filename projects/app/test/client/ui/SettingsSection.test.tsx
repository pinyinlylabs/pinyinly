// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { SettingsRow, SettingsSection } from "#client/ui/SettingsSection.tsx";

afterEach(() => {
  cleanup();
});

describe(`SettingsSection`, () => {
  test(`renders title, bottomCaption, and single child without dividers`, () => {
    render(
      <SettingsSection title="Theme" bottomCaption="Appearance settings">
        <SettingsRow
          title="Dark mode"
          description="Follow device appearance."
          control={<button type="button">Select</button>}
        />
      </SettingsSection>,
    );

    expect(screen.getByText(`Theme`)).toBeInTheDocument();
    expect(screen.getByText(`Appearance settings`)).toBeInTheDocument();
    expect(screen.getByText(`Dark mode`)).toBeInTheDocument();
    expect(screen.getByText(`Follow device appearance.`)).toBeInTheDocument();
    expect(screen.getByRole(`button`, { name: `Select` })).toBeInTheDocument();
    expect(screen.queryAllByTestId(`settings-section-divider`)).toHaveLength(0);
  });

  test(`renders dividers only between visible children and ignores nullish items`, () => {
    const extraItems = [`Third`, `Fourth`];

    render(
      <SettingsSection title="Learning">
        <SettingsRow title="First" control={<span>1</span>} />
        {null}
        {false}
        {undefined}
        {extraItems.map((title) => (
          <SettingsRow key={title} title={title} control={<span>ok</span>} />
        ))}
      </SettingsSection>,
    );

    expect(screen.getByText(`First`)).toBeInTheDocument();
    expect(screen.getByText(`Third`)).toBeInTheDocument();
    expect(screen.getByText(`Fourth`)).toBeInTheDocument();
    expect(screen.getAllByTestId(`settings-section-divider`)).toHaveLength(2);
  });

  test(`renders SettingsRow without description when omitted`, () => {
    render(<SettingsRow title="Bookmarks" control={<span>Toggle</span>} />);

    expect(screen.getByText(`Bookmarks`)).toBeInTheDocument();
    expect(screen.getByText(`Toggle`)).toBeInTheDocument();
  });
});
