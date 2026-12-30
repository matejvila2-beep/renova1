"use client";

import {useState, type ReactNode} from "react";
import {useServerInsertedHTML} from "next/navigation";
import {createStyleRegistry, StyleRegistry} from "styled-jsx";

// Include scoped page styles in the streamed HTML before hydration.
export default function PageStyles({children}:{children:ReactNode}) {
  const [registry] = useState(createStyleRegistry);
  useServerInsertedHTML(() => {
    const styles = registry.styles();
    registry.flush();
    return <>{styles}</>;
  });
  return <StyleRegistry registry={registry}>{children}</StyleRegistry>;
}
