import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedState } from '../data/seed';
import {
  addMessageState,
  approveDecisionState,
  buildExecutiveSummary,
  buildExportText,
  formatMessageForGmail,
  markMessageSentViaGmail,
  rejectDecisionState,
  simulateGmailWebhookState,
  suggestAssignee,
} from './bridgeLogic';

test('suggestAssignee routes tasks to the right participant', () => {
  assert.equal(suggestAssignee('Comparar cotizaciones de herreros').agent, 'Invictus');
  assert.equal(
    suggestAssignee('Coordinar agenda familiar con Carolina').agent,
    'Instinct'
  );
  assert.equal(
    suggestAssignee('Aprobar pago de anticipo al taller').agent,
    'Aarón'
  );
});

test('markMessageSentViaGmail transitions draft to sent_gmail and notifies', () => {
  const seed = createSeedState('2026-12-12T12:00:00.000Z');
  const next = markMessageSentViaGmail(seed, 'msg-3', '2026-12-12T12:05:00.000Z');
  const updated = next.messages.find((m) => m.id === 'msg-3');
  assert.equal(updated?.bridgeStatus, 'sent_gmail');
  assert.equal(updated?.gmailSubject, 'Coordinación Invictus');
  assert.equal(next.notifications.length, seed.notifications.length + 1);
});

test('addMessageState creates governance notice when Invictus writes to Instinct', () => {
  const seed = createSeedState('2026-12-12T12:00:00.000Z');
  const next = addMessageState(
    seed,
    {
      threadId: 'thread-cali-espeto',
      author: 'Invictus',
      recipient: 'Instinct',
      content: 'Seguimiento rutinario de horarios',
      connectorType: 'gmail_bridge',
    },
    '2026-12-12T12:10:00.000Z'
  );
  const added = next.messages[next.messages.length - 1];
  assert.equal(added.bridgeStatus, 'draft');
  assert.equal(next.notifications.length, seed.notifications.length + 1);
});

test('approveDecisionState updates decision, moves linked task to in_progress, and logs message', () => {
  const seed = createSeedState('2026-12-12T12:00:00.000Z');
  const next = approveDecisionState(
    seed,
    'dec-primer-paquete',
    'Texto editado para Gmail',
    '2026-12-12T12:15:00.000Z'
  );

  const decision = next.decisions.find((d) => d.id === 'dec-primer-paquete');
  assert.equal(decision?.status, 'approved');
  assert.equal(decision?.previewText, 'Texto editado para Gmail');

  const task = next.tasks.find((t) => t.id === 'task-confirmar');
  assert.equal(task?.status, 'in_progress');

  assert.equal(next.messages.length, seed.messages.length + 1);
  assert.equal(next.messages[next.messages.length - 1].author, 'Aarón');
});

test('rejectDecisionState records reason and keeps linked task unchanged', () => {
  const seed = createSeedState('2026-12-12T12:00:00.000Z');
  const next = rejectDecisionState(
    seed,
    'dec-primer-paquete',
    'Esperar confirmación de fechas con Carolina',
    '2026-12-12T12:20:00.000Z'
  );

  const decision = next.decisions.find((d) => d.id === 'dec-primer-paquete');
  assert.equal(decision?.status, 'rejected');
  assert.equal(decision?.rejectionReason, 'Esperar confirmación de fechas con Carolina');
  assert.equal(next.tasks.find((t) => t.id === 'task-confirmar')?.status, 'waiting_aaron');
});

test('formatMessageForGmail and buildExportText include key bridge metadata', () => {
  const seed = createSeedState('2026-12-12T12:00:00.000Z');
  const formatted = formatMessageForGmail(
    seed.threads[0],
    seed.messages[2],
    seed.bridge.gmailSubject
  );
  assert.match(formatted, /Asunto: Coordinación Invictus/);
  assert.match(formatted, /Cali/);

  const summary = buildExecutiveSummary(seed, '2026-12-12T12:00:00.000Z');
  assert.equal(summary.pendingDecisions.length, 1);
  assert.equal(summary.blockedInstinct.length, 1);
  assert.equal(summary.urgentAaron.length, 1);

  const exportText = buildExportText(seed, '2026-12-12T12:00:00.000Z');
  assert.match(exportText, /RESUMEN PUENTE INVICTUS–INSTINCT/);
  assert.match(exportText, /Coordinación Invictus/);
});

test('simulateGmailWebhookState inserts Instinct message and optional pending decision', () => {
  const seed = createSeedState('2026-12-12T12:00:00.000Z');
  const withoutApproval = simulateGmailWebhookState(
    seed,
    {
      threadId: 'thread-cali-espeto',
      content: 'Confirmado: el 22 dic en la tarde está libre.',
      requiresApproval: false,
    },
    '2026-12-12T12:30:00.000Z'
  );
  const lastMsg = withoutApproval.messages[withoutApproval.messages.length - 1];
  assert.equal(lastMsg.author, 'Instinct');
  assert.equal(lastMsg.connectorType, 'gmail_bridge');
  assert.equal(lastMsg.bridgeStatus, 'replied');
  assert.equal(withoutApproval.decisions.length, seed.decisions.length);

  const withApproval = simulateGmailWebhookState(
    seed,
    {
      threadId: 'thread-cali-espeto',
      content: 'El taller pide anticipo de $800.000 COP para reservar fecha.',
      requiresApproval: true,
      riskCategory: 'Gasto/Reserva',
    },
    '2026-12-12T12:35:00.000Z'
  );
  assert.equal(withApproval.decisions.length, seed.decisions.length + 1);
  assert.equal(withApproval.decisions[0].status, 'pending');
  assert.equal(withApproval.decisions[0].riskCategory, 'Gasto/Reserva');
  assert.equal(
    withApproval.decisions[0].previewText,
    'El taller pide anticipo de $800.000 COP para reservar fecha.'
  );
});
