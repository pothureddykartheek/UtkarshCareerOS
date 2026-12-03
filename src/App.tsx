/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CareerOSProvider } from "./context/CareerOSContext.tsx";
import { WorkspaceShell } from "./components/WorkspaceShell.tsx";
import { DiscoverViewFrame } from "./components/DiscoverViewFrame.tsx";

export default function App() {
  return (
    <CareerOSProvider>
      <WorkspaceShell>
        <DiscoverViewFrame />
      </WorkspaceShell>
    </CareerOSProvider>
  );
}
