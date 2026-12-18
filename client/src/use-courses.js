import { useEffect, useState } from 'react';

// The last list fetched, so going back draws at once and keeps the scroll spot.
let cache = null;

// Every course with its totals, from GET /api/courses/all.
export function useCourses() {
  const [courses, setCourses] = useState(cache);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch('/api/courses/all')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        cache = d.courses;
        setCourses(cache);
      })
      .catch(() => setFailed(true));
  }, []);
  return { courses, failed };
}
