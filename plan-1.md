

### Agent run evalator

New feature - the system automatically triggers a llm-as-a-judge-based evaluation for newly completed successful agent executions.

Evaluation should not block returning the results as soon as theyre ready
Evaluation should be observable in the frontend (show eval status (eval complete [...result] | in progress | failed) on each execution run, if appliccable)

Eval general prompt
* You are observing an end-to-end run of an agentic execution run. Your task is to evaluate if the agent did it's job well. Assign a score from 0 to 1 (0 - agent did not complete the task at hand as intrcutred, 0.5 - agent partially completed the task, 1 - agent completed the task as instructed)

Eval context - Input prompt, Execution artifacts (tools calls, ...), Output text + artifacts