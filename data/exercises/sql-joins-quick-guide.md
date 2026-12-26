# Career Atlas — SQL Joins Quick Guide (Offline Reference)

## Goal of the College Datasets Exercise
Combine `departments.csv` (5 college departments) and `students.csv` (12 enrolled students) to produce **one row per department** showing how many students enrolled—including **BA Economics**, which currently has **0** enrolled students.

---

## 1. Why `INNER JOIN` Misses Zero-Enrollment Departments
An `INNER JOIN` keeps only rows that match in **both** tables:

```sql
-- Drops BA Economics because no student has department_id = 105
SELECT d.department_id, d.department_name, COUNT(s.student_id) AS enrolled_students
FROM departments d
INNER JOIN students s ON d.department_id = s.department_id
GROUP BY d.department_id, d.department_name;
```

## 2. Use `LEFT JOIN` Starting From `departments`
A `LEFT JOIN` keeps **every** row from the left table (`departments`) and fills unmatched right-table columns (`students`) with `NULL`.

## 3. Why `COUNT(s.student_id)` Beats `COUNT(*)`
- `COUNT(*)` counts **every row**, including the `NULL` placeholder row created for BA Economics — wrongly reporting `1` instead of `0`.
- `COUNT(s.student_id)` ignores `NULL` values and accurately reports `0`.

## Worked Solution
```sql
SELECT d.department_id, d.department_name, COUNT(s.student_id) AS enrolled_students
FROM departments d
LEFT JOIN students s ON d.department_id = s.department_id
GROUP BY d.department_id, d.department_name
ORDER BY d.department_id;
```

## Expected Result (5 Rows)
| department_id | department_name | enrolled_students |
| :--- | :--- | ---: |
| 101 | MCA (Computer Applications) | 4 |
| 102 | BCA (Computer Applications) | 3 |
| 103 | BSc Computer Science | 3 |
| 104 | BCom Analytics | 2 |
| 105 | BA Economics | 0 |
