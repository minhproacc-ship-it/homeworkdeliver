# Security Spec — GiaoBài Firestore Rules

## 1. Data Invariants
1. A user profile at `/users/{userId}` can only be read or modified by its owner (`request.auth.uid == userId`).
2. A classroom at `/classrooms/{classId}` belongs strictly to one `teacherId`. Only that teacher may read, list, update, or delete it.
3. A student roster record at `/classrooms/{classId}/students/{studentId}` requires its parent classroom to exist and be owned by `request.auth.uid`.
4. An assignment at `/assignments/{assignmentId}` can be edited/deleted only by its `teacherId`. Only `published` assignments may be listed/read by other verified signed-in users.
5. A submission at `/assignments/{assignmentId}/submissions/{submissionId}` can be created only by an authenticated student whose `studentUid == request.auth.uid` for an existing `published` assignment. Only the parent assignment's `teacherId` may transition a submission from `submitted` to `graded`.
6. Once a submission reaches `status: 'graded'`, students cannot modify it.
7. An exam at `/exams/{examId}` embeds at most `100` questions to avoid unbounded arrays and per-question read storms. Only `teacherId` can create, update, or delete it.
8. An exam attempt at `/exams/{examId}/attempts/{attemptId}` is strictly immutable once created with `status: 'completed'`.
9. Reusable questions at `/questionBank/{questionId}` are private to their `teacherId`.
10. Every document ID matches `^[a-zA-Z0-9_\-]+$` with max length `128`.
11. All string fields carry explicit `.size()` upper bounds matching `firebase-blueprint.json`.
12. All creation/update timestamps strictly require `request.time`.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Unauthenticated read of `/users/u1`**: Denied because `request.auth == null`.
2. **Cross-user PII read of `/users/otherUid`**: Denied because `userId != request.auth.uid`.
3. **Spoofed classroom `teacherId`**: Creating `/classrooms/c1` with `teacherId: 'victim'` denied by `incoming().teacherId == request.auth.uid`.
4. **Shadow field injection**: Creating `/classrooms/c1` with extra `isAdmin: true` denied by `keys().hasOnly(...)`.
5. **ID poisoning**: Creating `/classrooms/bad$id!!` denied by `isValidId(classId)`.
6. **Oversized title/string (DoW)**: Creating `/assignments/a1` with 10,000-char `title` denied by `title.size() <= 160`.
7. **Unverified email write**: Creating `/exams/e1` with `email_verified: false` denied by `isVerified()`.
8. **Orphaned student roster entry**: Creating `/classrooms/missing/students/s1` denied by parent `get(...)` check.
9. **Student self-grading submission**: Student updating `score` / `status: 'graded'` on `/assignments/a1/submissions/sub1` denied because only `teacherId` may grade.
10. **Mutating graded submission**: Student editing `content` after `status == 'graded'` denied by terminal state lock.
11. **Tampering completed exam attempt**: Updating `score` on `/exams/e1/attempts/at1` denied by `allow update: if false`.
12. **Blanket query scraping on `/classrooms`**: Listing `/classrooms` without `where('teacherId', '==', uid)` denied by `resource.data.teacherId == request.auth.uid`.
