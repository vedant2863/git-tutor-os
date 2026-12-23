"""Private mentor guidance notes for all 12 Git Tutor OS labs (Phases 1-8).

Pure Python stdlib module — zero LiveKit SDK coupling.
"""

from __future__ import annotations

from .models import HintLevel, LabMentorNote

LAB_MENTOR_NOTES: dict[str, LabMentorNote] = {
    "phase-1-fundamentals": LabMentorNote(
        lab_id="phase-1-fundamentals",
        goal="Initialize repo, stage notes.md, and create the first commit on main.",
        key_concepts=("working directory", "staging index", "HEAD pointer"),
        common_pitfalls=("Forgetting git add before git commit", "Running git commit before git init"),
        hints={
            HintLevel.GUIDING_QUESTION: "Which zone holds changes right before Git records a commit snapshot?",
            HintLevel.CONCEPT_NAME: "Three-zone model (Working Directory, Staging Index, HEAD)",
            HintLevel.WORKFLOW_IDEA: "Initialize the repo, stage notes.md, then commit with a message.",
            HintLevel.SINGLE_COMMAND: "git init",
        },
    ),
    "phase-2-branch-sync": LabMentorNote(
        lab_id="phase-2-branch-sync",
        goal="Pull origin/main updates, branch feature/navbar, and push with -u tracking.",
        key_concepts=("origin/main", "fetch vs pull", "upstream tracking"),
        common_pitfalls=("Forgetting -u on first push", "Branching before syncing origin/main"),
        hints={
            HintLevel.GUIDING_QUESTION: "How do you integrate commits already pushed to origin/main?",
            HintLevel.CONCEPT_NAME: "Remote-tracking branches and upstream tracking",
            HintLevel.WORKFLOW_IDEA: "Pull origin/main, create feature/navbar, and push with -u.",
            HintLevel.SINGLE_COMMAND: "git pull origin main",
        },
    ),
    "phase-3-worktrees": LabMentorNote(
        lab_id="phase-3-worktrees",
        goal="Prune stale /repo-stale metadata and add linked worktree /repo-hotfix on branch hotfix.",
        key_concepts=("worktree", "shared object store", "prune"),
        common_pitfalls=("Checking out a branch already active in another worktree"),
        hints={
            HintLevel.GUIDING_QUESTION: "Which worktree subcommand cleans up metadata whose directory is gone?",
            HintLevel.CONCEPT_NAME: "Worktree lifecycle (add, list, remove, prune)",
            HintLevel.WORKFLOW_IDEA: "List worktrees, prune stale metadata, then add /repo-hotfix on branch hotfix.",
            HintLevel.SINGLE_COMMAND: "git worktree prune",
        },
    ),
    "phase-4-rebase-demo": LabMentorNote(
        lab_id="phase-4-rebase-demo",
        goal="Resume paused rebase conflict in rebase-demo.txt, stage it, and run git rebase --continue.",
        key_concepts=("detached HEAD during rebase", "conflict markers", "continue vs skip vs abort"),
        common_pitfalls=("Running git commit instead of git rebase --continue", "Leaving conflict markers in rebase-demo.txt"),
        hints={
            HintLevel.GUIDING_QUESTION: "Why is HEAD detached right now, and which three markers inside rebase-demo.txt must be removed?",
            HintLevel.CONCEPT_NAME: "Paused rebase conflict state & marker resolution",
            HintLevel.WORKFLOW_IDEA: "Edit rebase-demo.txt to remove markers, save, git add it, then continue the rebase.",
            HintLevel.SINGLE_COMMAND: "git rebase --continue",
        },
    ),
    "phase-4-add-add-conflict": LabMentorNote(
        lab_id="phase-4-add-add-conflict",
        goal="Trigger and resolve CONFLICT (add/add) on config.json when merging topic.",
        key_concepts=("add/add conflict", "three-way merge", "merge commit"),
        common_pitfalls=("Forgetting to stage config.json after editing"),
        hints={
            HintLevel.GUIDING_QUESTION: "How does an add/add conflict differ from a regular content conflict?",
            HintLevel.CONCEPT_NAME: "CONFLICT (add/add) on newly created files",
            HintLevel.WORKFLOW_IDEA: "Merge topic, resolve config.json markers, stage, and commit the merge.",
            HintLevel.SINGLE_COMMAND: "git merge topic",
        },
    ),
    "phase-4-squash-and-reflog": LabMentorNote(
        lab_id="phase-4-squash-and-reflog",
        goal="Locate the dropped commit in git reflog and recover lost-work.txt.",
        key_concepts=("reflog", "unreachable commits", "reset --hard"),
        common_pitfalls=("Assuming hard reset permanently deletes commits immediately"),
        hints={
            HintLevel.GUIDING_QUESTION: "Where does Git record every commit HEAD previously pointed to?",
            HintLevel.CONCEPT_NAME: "Reflog safety net for unreachable commits",
            HintLevel.WORKFLOW_IDEA: "Run git reflog, copy the hash of the lost commit, and reset HEAD to it.",
            HintLevel.SINGLE_COMMAND: "git reflog",
        },
    ),
    "phase-5-tags-semver": LabMentorNote(
        lab_id="phase-5-tags-semver",
        goal="Create annotated tag v1.1.0 and push tags to origin.",
        key_concepts=("annotated vs lightweight tag", "Semantic Versioning", "push --tags"),
        common_pitfalls=("Forgetting that git push does not push tags unless --tags is passed"),
        hints={
            HintLevel.GUIDING_QUESTION: "Should a release version use a moving branch or an immutable annotated tag?",
            HintLevel.CONCEPT_NAME: "Annotated tags & Semantic Versioning (MAJOR.MINOR.PATCH)",
            HintLevel.WORKFLOW_IDEA: "Create annotated tag v1.1.0 at HEAD, then push tags to origin.",
            HintLevel.SINGLE_COMMAND: 'git tag -a v1.1.0 -m "Add dashboard feature"',
        },
    ),
    "phase-6-releases-render": LabMentorNote(
        lab_id="phase-6-releases-render",
        goal="Inspect CI/Render YAML, tag v1.2.0, push tags, and practice simulated release/rollback.",
        key_concepts=("GitHub Releases", "GitHub Actions CI/CD", "Render rollback"),
        common_pitfalls=("Deploying untagged mutable branches instead of immutable release tags"),
        hints={
            HintLevel.GUIDING_QUESTION: "Which Git object gives GitHub Releases and Render an immutable version to roll back to?",
            HintLevel.CONCEPT_NAME: "Version-tagged CI/CD releases & Render rollbacks",
            HintLevel.WORKFLOW_IDEA: "Create annotated tag v1.2.0, push tags to origin, then trigger the release panel.",
            HintLevel.SINGLE_COMMAND: 'git tag -a v1.2.0 -m "Release v1.2.0"',
        },
    ),
    "phase-7-clean-stash-revert": LabMentorNote(
        lab_id="phase-7-clean-stash-revert",
        goal="Safely revert HEAD and clean untracked temp.txt while keeping ignored debug.log.",
        key_concepts=("revert vs reset", "git clean -fd", ".gitignore"),
        common_pitfalls=("Passing -x to git clean and wiping ignored files"),
        hints={
            HintLevel.GUIDING_QUESTION: "Why is git revert safer than git reset --hard on a shared branch?",
            HintLevel.CONCEPT_NAME: "Safe history reversal & git clean",
            HintLevel.WORKFLOW_IDEA: "Revert HEAD, then run git clean -fd without -x.",
            HintLevel.SINGLE_COMMAND: "git revert HEAD",
        },
    ),
    "phase-7-bisect-submodule-fsck": LabMentorNote(
        lab_id="phase-7-bisect-submodule-fsck",
        goal="Use git bisect to pinpoint the regression commit and register submodule libs/ui.",
        key_concepts=("binary search bisect", "submodules", "fsck"),
        common_pitfalls=("Forgetting git bisect reset after finding the culprit"),
        hints={
            HintLevel.GUIDING_QUESTION: "How can Git locate a bug across many commits in logarithmic steps?",
            HintLevel.CONCEPT_NAME: "Binary search debugging (git bisect) & submodules",
            HintLevel.WORKFLOW_IDEA: "Start bisect, mark bad/good, reset bisect, then add submodule libs/ui.",
            HintLevel.SINGLE_COMMAND: "git bisect start",
        },
    ),
    "phase-8-team-pr-fork": LabMentorNote(
        lab_id="phase-8-team-pr-fork",
        goal="Fetch upstream, avoid direct push to protected main, and push feature/profile for PR.",
        key_concepts=("protected branches", "fork & upstream", "Pull Request workflow"),
        common_pitfalls=("Trying to push directly to protected main"),
        hints={
            HintLevel.GUIDING_QUESTION: "When origin/main is protected against direct pushes, what branch carries your change?",
            HintLevel.CONCEPT_NAME: "Protected branches, PR workflow & fork/upstream sync",
            HintLevel.WORKFLOW_IDEA: "Fetch upstream, switch to a new branch feature/profile, and push it to origin.",
            HintLevel.SINGLE_COMMAND: "git fetch upstream",
        },
    ),
    "phase-8-release-hotfix": LabMentorNote(
        lab_id="phase-8-release-hotfix",
        goal="Cherry-pick hotfix/security onto main and tag patch release v1.0.1.",
        key_concepts=("hotfix workflow", "cherry-pick backport", "patch SemVer"),
        common_pitfalls=("Cherry-picking while still checked out on the hotfix branch"),
        hints={
            HintLevel.GUIDING_QUESTION: "How do you apply one specific hotfix commit onto main without merging unrelated work?",
            HintLevel.CONCEPT_NAME: "Hotfix isolation & cherry-pick backport",
            HintLevel.WORKFLOW_IDEA: "Cherry-pick hotfix/security while on main, then create annotated tag v1.0.1.",
            HintLevel.SINGLE_COMMAND: "git cherry-pick hotfix/security",
        },
    ),
}


def get_lab_note(lab_id: str) -> LabMentorNote | None:
    """Return the mentor note for ``lab_id`` if registered."""
    return LAB_MENTOR_NOTES.get(lab_id)
