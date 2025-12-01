// src/components/layout/ChartLayout.tsx
"use client";

import React from "react";

export type ChartPanelRender = (height: number) => React.ReactNode;

export type ChartPanelProps = {
  side?: "left" | "right";
  heightRatio?: number;
  children: ChartPanelRender;
};

type LayoutProps = {
  leftWidth?: number;
  baseHeight?: number;
  gapRem?: number;
  children: React.ReactNode;
};

function Panel(_props: ChartPanelProps) {
  // Marker only; ChartLayout reads its props and does the actual rendering.
  return null;
}

function ChartLayout({
  leftWidth = 0.6,
  baseHeight = 360,
  gapRem = 1,
  children,
}: LayoutProps) {
  const leftPanels: React.ReactNode[] = [];
  const rightPanels: React.ReactNode[] = [];

  React.Children.forEach(children, (child, idx) => {
    if (!React.isValidElement(child)) return;

    const props = child.props as ChartPanelProps;
    const side = props.side ?? "left";
    const heightRatio = props.heightRatio ?? 1;
    const panelHeight = baseHeight * heightRatio;
    const container = (
      <div key={idx} className="rounded border p-4">
        {props.children(panelHeight)}
      </div>
    );

    if (side === "left") {
      leftPanels.push(container);
    } else {
      rightPanels.push(container);
    }
  });

  const leftStyle: React.CSSProperties = {
    flexBasis: `${leftWidth * 100}%`,
  };
  const rightStyle: React.CSSProperties = {
    flexBasis: `${(1 - leftWidth) * 100}%`,
  };
  const gapStyle: React.CSSProperties = {
    columnGap: `${gapRem}rem`,
  };

  return (
    <div className="flex flex-col gap-4 lg:flex-row" style={gapStyle}>
      <div className="flex flex-col gap-4" style={leftStyle}>
        {leftPanels}
      </div>
      <div className="flex flex-col gap-4" style={rightStyle}>
        {rightPanels}
      </div>
    </div>
  );
}

ChartLayout.Panel = Panel;

export default ChartLayout;
