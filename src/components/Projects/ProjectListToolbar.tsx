import { Toolbar, ToolbarButton } from '../Ui/Toolbar';
import { useState } from 'react';
import { CreateProjectDialogContainer } from '../Dialogs/CreateProjectDialogContainer.tsx';

export function ProjectListToolbar({ onProjectCreated }: { onProjectCreated?: () => void }) {
  const [dialogCreateProjectIsOpen, setDialogIsOpen] = useState(false);
  return (
    <>
      <Toolbar>
        <ToolbarButton icon="add" text="Project" onClick={() => setDialogIsOpen(true)} />
      </Toolbar>
      <CreateProjectDialogContainer
        isOpen={dialogCreateProjectIsOpen}
        setIsOpen={setDialogIsOpen}
        onProjectCreated={onProjectCreated}
      />
    </>
  );
}
