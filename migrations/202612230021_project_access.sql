-- Existing memberships retain workspace-wide access. Restricted memberships
-- must belong to a non-manager role and can receive explicit project grants.
ALTER TABLE workspace_memberships
    ADD COLUMN access_scope TEXT NOT NULL DEFAULT 'workspace',
    ADD CONSTRAINT workspace_memberships_access_scope
        CHECK (access_scope IN ('workspace', 'projects')
            AND (access_scope = 'workspace' OR role IN ('member', 'guest')));

ALTER TABLE projects ADD CONSTRAINT projects_workspace_project_unique UNIQUE (workspace_id, id);

CREATE TABLE workspace_project_access (
    workspace_id UUID NOT NULL,
    user_id UUID NOT NULL,
    project_id UUID NOT NULL,
    PRIMARY KEY (workspace_id, user_id, project_id),
    FOREIGN KEY (workspace_id, user_id)
        REFERENCES workspace_memberships (workspace_id, user_id) ON DELETE CASCADE,
    FOREIGN KEY (workspace_id, project_id)
        REFERENCES projects (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX workspace_project_access_project ON workspace_project_access (workspace_id, project_id);
