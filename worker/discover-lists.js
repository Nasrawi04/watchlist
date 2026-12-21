/* The Discover lists' names and descriptions, for link previews and search engines (index.js, listsPage): list key → [title, description].
   The same words as the page itself (js/discover-categories.js: DISCOVER_CATEGORIES › title, DISCOVER_META › desc) — change both together.
   "Recommended for You" is left out: it's worked out for each member. */
export default {
  trending_week: ['Trending This Week', 'The movies and shows the whole world is watching most this week, refreshed every day.'],
  popular: ['What\'s Popular', 'What people are searching for, adding and talking about right now: movies and shows side by side.'],
  airing_today: ['Airing Today', 'Shows with a new episode out today, wherever you are in the world.'],
  out_now: ['Out Now', 'Films in cinemas right now, side by side with the ones that came out on streaming in the last 30 days.'],
  top_rated_mss: ['Top Rated on MSF', 'The titles MyScreenFolio members rate the highest, ranked by everyone’s scores combined.'],
  top_rated_mss_movies: ['Top 250 Movies on MSF', 'The 250 films MyScreenFolio members rate the highest. Anime and cartoons have lists of their own. A film needs scores from at least 2 members.'],
  top_rated_mss_tv: ['Top 250 TV Shows on MSF', 'The 250 shows MyScreenFolio members rate the highest. Anime and cartoons have lists of their own. A show needs scores from at least 2 members.'],
  top_rated_mss_anime: ['Top 250 Anime on MSF', 'The 250 anime, series and films, MyScreenFolio members rate the highest. A title needs scores from at least 2 members.'],
  top_rated_mss_cartoons: ['Top 250 Cartoons on MSF', 'The 250 cartoons, series and films, MyScreenFolio members rate the highest. A title needs scores from at least 2 members.'],
  top_seasons_mss: ['Highest-Rated Seasons on MSF', 'The 250 whole seasons MyScreenFolio members rate the highest. A season needs scores from at least 2 members.'],
  top_episodes_mss: ['Highest-Rated Episodes on MSF', 'The 250 single episodes MyScreenFolio members rate the highest. An episode needs scores from at least 2 members.'],
  top250_movies: ['Top 250 Movies', 'The best-rated films on TMDB with at least 5,000 votes, so brand-new releases can’t jump the queue.'],
  top250_shows: ['Top 250 Shows', 'The best-rated shows on TMDB with at least 1,000 votes. Anime and family cartoons have lists of their own.'],
  top250_anime: ['Top 250 Anime', 'The best-rated anime series and films on TMDB with at least 1,000 votes, in one ranking.'],
  top250_cartoons: ['Top 250 Cartoons', 'The best-rated cartoons, series and films, with at least 1,000 votes on TMDB. Anime and adult animation are left out.'],
  niche_movies: ['Niche Movies', 'Films with glowing scores that almost nobody has rated yet: between 50 and 300 votes on TMDB.'],
  niche_shows: ['Niche Shows', 'Shows with glowing scores that almost nobody has rated yet: between 50 and 300 votes on TMDB.'],
  upcoming_movies: ['Upcoming Movies', 'Films coming to cinemas over the next few weeks, most anticipated first.'],
  upcoming_tv: ['Upcoming TV Shows', 'Brand-new series that haven’t premiered yet, most anticipated first.'],
  top_seasons: ['Highest-Rated Seasons', 'The best-rated seasons of TMDB’s top shows. A season needs 50 votes across its episodes, and its show more than 900.'],
  top_episodes: ['Highest-Rated Episodes', 'The best-rated episodes of TMDB’s top shows. An episode needs at least 20 votes, and its show more than 900.'],
  upcoming_anime: ['Upcoming Anime', 'Anime series and films that haven’t come out yet, most anticipated first.'],
  upcoming_cartoons: ['Upcoming Cartoons', 'Family animation, series and films, that hasn’t come out yet, most anticipated first.'],
};
