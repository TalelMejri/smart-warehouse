/**
 * Team information shown on the landing page.
 * Fill in your team name, institution and members before the jury presentation.
 * While `members` is empty, the page shows the team's competency profile instead of names.
 */
export const TEAM: {
  name: string
  institution: string
  members: { name: string; role: string }[]
  contact: string
} = {
  name: '',
  institution: '',
  members: [],
  contact: '',
}
