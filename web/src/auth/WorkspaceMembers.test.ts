import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import WorkspaceMembers from "./WorkspaceMembers.svelte";

test("loads and displays workspace members", async () => {
  const members = [
    {
      user_id: "user-1",
      username: "owner_user",
      display_name: "Owner User",
      role: "owner",
    },
    {
      user_id: "user-2",
      username: "alice",
      display_name: "Alice Cooper",
      role: "admin",
    },
  ];

  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ members }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  render(WorkspaceMembers, {
    workspace: {
      id: "ws-1",
      name: "Engineering",
      slug: "engineering",
      role: "owner",
    },
    currentUserId: "user-1",
  });

  await waitFor(() => {
    expect(screen.getByText("Owner User")).toBeTruthy();
    expect(screen.getByText("@owner_user")).toBeTruthy();
    expect(screen.getByText("Alice Cooper")).toBeTruthy();
    expect(screen.getByText("@alice")).toBeTruthy();
  });
});

test("allows owner to add a new member", async () => {
  const members = [
    {
      user_id: "user-1",
      username: "owner_user",
      display_name: "Owner User",
      role: "owner",
    },
  ];

  const fetchMock = vi.fn().mockImplementation((url, init) => {
    if (init?.method === "POST") {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            user_id: "user-2",
            username: "bob",
            display_name: "Bob Builder",
            role: "member",
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        ),
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify({ members }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  });
  vi.stubGlobal("fetch", fetchMock);

  render(WorkspaceMembers, {
    workspace: {
      id: "ws-1",
      name: "Engineering",
      slug: "engineering",
      role: "owner",
    },
    currentUserId: "user-1",
  });

  await waitFor(() => {
    expect(screen.getByText("Owner User")).toBeTruthy();
  });

  const usernameInput = screen.getByLabelText(/username/i);
  await fireEvent.input(usernameInput, { target: { value: "bob" } });

  const submitBtn = screen.getByRole("button", { name: /add to workspace/i });
  await fireEvent.click(submitBtn);

  await waitFor(() => {
    expect(screen.getByText(/added @bob as member/i)).toBeTruthy();
    expect(screen.getByText("Bob Builder")).toBeTruthy();
  });
});

test("shows transfer ownership button for owner and opens modal", async () => {
  const members = [
    {
      user_id: "user-1",
      username: "owner_user",
      display_name: "Owner User",
      role: "owner",
    },
    {
      user_id: "user-2",
      username: "alice",
      display_name: "Alice Cooper",
      role: "admin",
    },
  ];

  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ members }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  render(WorkspaceMembers, {
    workspace: {
      id: "ws-1",
      name: "Engineering",
      slug: "engineering",
      role: "owner",
    },
    currentUserId: "user-1",
  });

  await waitFor(() => {
    expect(screen.getByText("Owner User")).toBeTruthy();
  });

  const transferBtn = screen.getByRole("button", {
    name: /transfer ownership/i,
  });
  await fireEvent.click(transferBtn);

  await waitFor(() => {
    expect(screen.getByLabelText(/new owner/i)).toBeTruthy();
    expect(screen.getByLabelText(/your password confirmation/i)).toBeTruthy();
  });
});

test("adds a project-only member and revokes their project grants", async () => {
  const owner = {
    user_id: "user-1",
    username: "owner",
    display_name: "Owner",
    role: "owner",
  };
  const bob = {
    user_id: "user-2",
    username: "bob",
    display_name: "Bob",
    role: "member",
    access_scope: "projects",
    project_ids: ["project-1"],
  };
  const fetchMock = vi
    .fn()
    .mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        expect(JSON.parse(init.body as string)).toEqual({
          username: "bob",
          role: "member",
          access_scope: "projects",
          project_ids: ["project-1"],
        });
        return Promise.resolve(Response.json(bob, { status: 201 }));
      }
      if (init?.method === "PUT") {
        expect(url).toBe("/api/v1/workspaces/ws-1/members/user-2/access");
        expect(JSON.parse(init.body as string)).toEqual({
          access_scope: "projects",
          project_ids: [],
        });
        return Promise.resolve(Response.json({ ...bob, project_ids: [] }));
      }
      if (url.includes("/projects?"))
        return Promise.resolve(
          Response.json({
            projects: [
              { id: "project-1", name: "Website", key: "WEB", archived: false },
              { id: "project-2", name: "Finance", key: "FIN", archived: false },
            ],
          }),
        );
      return Promise.resolve(Response.json({ members: [owner] }));
    });
  vi.stubGlobal("fetch", fetchMock);
  render(WorkspaceMembers, {
    workspace: {
      id: "ws-1",
      name: "Engineering",
      slug: "engineering",
      role: "owner",
    },
    currentUserId: "user-1",
  });
  await screen.findByText("Owner");
  await fireEvent.input(screen.getByLabelText(/username/i), {
    target: { value: "bob" },
  });
  await fireEvent.click(screen.getByLabelText("Access", { exact: true }));
  await fireEvent.click(
    await screen.findByRole("option", { name: /specific projects/i }),
  );
  const website = await screen.findByRole("checkbox", { name: /website/i });
  const submit = screen.getByRole("button", {
    name: "Add to workspace",
  }) as HTMLButtonElement;
  expect(submit.disabled).toBe(true);
  await fireEvent.click(website);
  expect(submit.disabled).toBe(false);
  await fireEvent.click(submit);
  await screen.findByText("Bob");
  await fireEvent.click(
    screen.getByRole("button", { name: "Edit access for @bob" }),
  );
  await screen.findByRole("dialog", { name: "Edit project access" });
  const selected = screen.getByRole("checkbox", {
    name: /website/i,
  }) as HTMLInputElement;
  expect(selected.checked).toBe(true);
  await fireEvent.click(selected);
  await fireEvent.click(screen.getByRole("button", { name: "Save access" }));
  await screen.findByText(/No projects/);
  expect(
    fetchMock.mock.calls.filter(([, init]) => init?.method === "PUT"),
  ).toHaveLength(1);
});
