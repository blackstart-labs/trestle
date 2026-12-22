<script lang="ts">
  import Button from "./Button.svelte";
  import Modal from "./Modal.svelte";
  import type { Question } from "../lib/confirm";

  let {
    title,
    description,
    confirm,
    danger = false,
    onanswer,
  }: Question & { onanswer: (yes: boolean) => void } = $props();
</script>

<Modal
  {title}
  {description}
  tone={danger ? "danger" : undefined}
  onclose={() => onanswer(false)}
>
  <div class="dialog-actions">
    <Button variant="quiet" onclick={() => onanswer(false)}>Cancel</Button>
    <Button
      variant={danger ? "danger" : "primary"}
      onclick={() => onanswer(true)}>{confirm}</Button
    >
  </div>
</Modal>
