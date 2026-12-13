import assert from 'node:assert/strict'
import test from 'node:test'
import { projectRuleError, type ProjectState } from './projectRules.js'

const ordinary: ProjectState = { isProject: false, parentId: null, taskCount: 0 }
const project = { id: 5, isProject: true }

test('an ordinary ticket can be linked to a project, switched and unlinked', () => {
  assert.equal(projectRuleError(1, ordinary, { parentId: 5 }, project), null)
  assert.equal(projectRuleError(1, { ...ordinary, parentId: 5 }, { parentId: 6 }, { id: 6, isProject: true }), null)
  assert.equal(projectRuleError(1, { ...ordinary, parentId: 5 }, { parentId: null }, null), null)
})

test('self-links and non-project parents are rejected', () => {
  assert.match(projectRuleError(5, ordinary, { parentId: 5 }, { id: 5, isProject: false }) ?? '', /own parent/)
  assert.match(projectRuleError(1, ordinary, { parentId: 7 }, { id: 7, isProject: false }) ?? '', /must be a project/)
})

test('projects cannot be nested', () => {
  assert.match(projectRuleError(1, { ...ordinary, isProject: true }, { parentId: 5 }, project) ?? '', /cannot belong/)
  assert.match(projectRuleError(1, ordinary, { isProject: true, parentId: 5 }, project) ?? '', /cannot belong/)
})

test('a linked task cannot become a project until it is unlinked', () => {
  const linked = { ...ordinary, parentId: 5 }
  assert.match(projectRuleError(1, linked, { isProject: true }, null) ?? '', /Unlink this ticket/)
  assert.match(projectRuleError(1, linked, { isProject: true, parentId: null }, null) ?? '', /Unlink this ticket/)
  assert.equal(projectRuleError(1, ordinary, { isProject: true }, null), null)
})

test('a project with linked tasks cannot become an ordinary ticket', () => {
  assert.match(projectRuleError(5, { isProject: true, parentId: null, taskCount: 2 }, { isProject: false }, null) ?? '', /2 linked task/)
  assert.equal(projectRuleError(5, { isProject: true, parentId: null, taskCount: 0 }, { isProject: false }, null), null)
})
