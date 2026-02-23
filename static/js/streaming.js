/*
    STREAMING.JS

    WRITTEN BY Ben Cerbin

    BUILDS SPOTIFY METRIC ANALYSIS DASHBOARD
*/

//create tooltip 

const tooltip = d3.select("body")
  .append("div")
  .attr("class", "tooltip");

/* =========================
   GLOBAL STATE

   state variables to access between functions
========================= */

const state = {
  tracks: null,
  topArtists: null,
  platformStats: null,

  barChart: {
    currentMetric: "Spotify Streams"
  },

  scatterFilter: {
    currentFilter: "All Songs",
    hoveredArtist: null
  },

  platformFilter: {
    currentFilter: "Total"
  },

  platformVisibility: {
  Spotify: true,
  TikTok: true,
  YouTube: true
}

};

/* =========================
   INITIALIZE DASHBOARD

   grabs api, sets state variables, and calls all functions
========================= */

init();


function init() {
  Promise.all([
    d3.json("/api/tracks"),
    d3.json("/api/top-artists"),
    d3.json("/api/platform-comparison")
  ])
  .then(([tracksRes, topArtists, platformStats]) => {

    document.getElementById("loading").style.display = "none";

    state.tracks = tracksRes.data;   // IMPORTANT
    state.topArtists = topArtists;      //FIX THIS--DO I REALLY NEED THIS? 
    state.platformStats = platformStats;
    state.artistMetrics = mergeArtistMetrics(
        state.topArtists,
        state.tracks
);

    createScatterButtons();
    createMetricButtons();
    createPlatformButtons();
    renderDashboard();

  })
  .catch(err => {
    console.error("Error loading data:", err);
  });

  window.addEventListener("resize", renderDashboard);
}

/* =========================
  MERGE ARTIST METRICS

  in order to sort the top 10 artists by multiple metrics, data needs to be drawn
  from two different api calls, which then need to be merged. This function does that mergre.

  returns: merged mapping of an artist and their spotify streams, total reach, playlist count, and popularity
========================= */


function mergeArtistMetrics(topArtists, tracks) {

  // Group all tracks by artist
  const grouped = d3.group(tracks, d => d.Artist);

  return topArtists.map(artistObj => {

    const artistName = artistObj.Artist;
    const artistTracks = grouped.get(artistName) || [];

    return {
      Artist: artistName,
      "Spotify Streams": artistObj["Spotify Streams"],

      "Total Reach": d3.sum(artistTracks, d => d["Spotify Playlist Reach"]),

      "Playlist Count": d3.mean(artistTracks, d => d["Spotify Playlist Count"]) || 0,

      "Popularity": d3.mean(artistTracks, d => d["Spotify Popularity"] || 0)
    };
  });
}


/* =========================
   CREATE METRIC BUTTONS

   function to create the buttons for switching between the metrics of the top 10 artists 
========================= */

function createMetricButtons() {

  const metrics = [
    "Spotify Streams",
    "Total Reach",
    "Playlist Count",
  ];

  const controls = d3.select("#bar-controls");

  controls.selectAll("button")
    .data(metrics)
    .enter()
    .append("button")
    .attr("type", "button")
    .text(d => d)
    .classed("active", d => d === state.barChart.currentMetric)
    .on("click", function(event, metric) {

      // Update state
      state.barChart.currentMetric = metric;

      // Update active styling
      controls.selectAll("button")
        .classed("active", false);

      d3.select(this).classed("active", true);

      // Re-render only bar chart
      renderTopArtists(
        d3.select("#bar-chart"),
        state.artistMetrics
      );
    });
}

/* =========================
    CREATE SCATTER BUTTONS 

   function to create the buttons for switching between the song filters of the track watch
========================= */

function createScatterButtons() {
    const metrics = [
    "All Songs",
    "New Songs",
    "Trending",
  ];

  const controls = d3.select("#scatter-controls");

  controls.selectAll("button")
    .data(metrics)
    .enter()
    .append("button")
    .attr("type", "button")
    .text(d => d)
    .classed("active", d => d === state.scatterFilter.currentFilter)
    .on("click", function(event, metric) {

      // Update state
      state.scatterFilter.currentFilter = metric;

      // Update active styling
      controls.selectAll("button")
        .classed("active", false);

      d3.select(this).classed("active", true);

      // Re-render only bar chart
      renderScatterPlot(
        d3.select("#scatter-chart"),
        state.tracks
      );
    });
}

/* =========================
    CREATE PLATFORM BUTTONS 

   function to create the buttons for switching between the filters of the platform comparison
========================= */


function createPlatformButtons() {
    const metrics = [
    "Total",
    "Average",
    "Median",
  ];

  const controls = d3.select("#platform-controls");

  controls.selectAll("button")
    .data(metrics)
    .enter()
    .append("button")
    .attr("type", "button")
    .text(d => d)
    .classed("active", d => d === state.platformFilter.currentFilter)
    .on("click", function(event, metric) {

      // Update state
      state.platformFilter.currentFilter = metric;

      // Update active styling
      controls.selectAll("button")
        .classed("active", false);

      d3.select(this).classed("active", true);

      // Re-render only bar chart
      renderPlatformComparison(
        d3.select("#platform-chart"),
        state.platformStats
      );
    });
}



/* =========================
   RENDER DASHBOARD

   with one function call, renders all functions
========================= */

function renderDashboard() {

  renderScatterPlot(
    d3.select("#scatter-chart"),
    state.tracks
  );

  renderTopArtists(d3.select("#bar-chart"), state.artistMetrics);
    
  
  renderPlatformComparison(d3.select("#platform-chart"), state.platformStats);
}

/* =========================
   SCATTER PLOT
   Streams vs Playlist Reach

========================= */

function renderScatterPlot(container, data) {

  if (!data) { 
    console.error("No data provided to renderTopArtists()");
    return;

};

  const width = container.node().getBoundingClientRect().width;
  const height = 400;

  const margin = { top: 40, right: 40, bottom: 60, left: 80 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  /* =============================
     FILTER DATA
  ============================= */

  let filteredData = data;
  const filter = state.scatterFilter.currentFilter;

    if (state.scatterFilter.hoveredArtist) {
    filteredData = filteredData.filter(track =>
        track.Artist === state.scatterFilter.hoveredArtist
    );
    }

  if (filter === "New Songs") {
    filteredData = data.filter(d => {
      if (!d["Release Date"]) return false;
      const year = new Date(d["Release Date"]).getFullYear();
      return year === 2024;
    });
  }

  if (filter === "Trending") {
    filteredData = data.filter(d => +d["Spotify Popularity"] >= 90);
  }

  

  /* =============================
     CREATE SVG ONCE
  ============================= */

  let svg = container.select("svg");

  if (svg.empty()) {

    svg = container.append("svg")
      .attr("width", width)
      .attr("height", height);

    const g = svg.append("g")
      .attr("class", "chart-group")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    svg.append("defs")
      .append("clipPath")
      .attr("id", "clip-scatter")
      .append("rect")
      .attr("width", innerWidth)
      .attr("height", innerHeight);

    g.append("g").attr("class", "x-axis");
    g.append("g").attr("class", "y-axis");

    g.append("g")
      .attr("class", "plot")
      .attr("clip-path", "url(#clip-scatter)");

    g.append("text")
        .attr("class", "x-label")
        .attr("text-anchor", "middle")
        .attr("x", innerWidth / 2)
        .attr("y", innerHeight + 45)
        .text("Spotify Streams");

    g.append("text")
        .attr("class", "y-label")
        .attr("text-anchor", "middle")
        .attr("transform", "rotate(-90)")
        .attr("x", -innerHeight / 2)
        .attr("y", -55)
        .text("Spotify Playlist Reach");
  }

  const g = svg.select(".chart-group");
  const plot = g.select(".plot");
  const xAxisG = g.select(".x-axis");
  const yAxisG = g.select(".y-axis");

  /* =============================
     SCALES
  ============================= */

  const xMax = d3.max(filteredData, d => d["Spotify Streams"]) || 0;
  const yMax = d3.max(filteredData, d => d["Spotify Playlist Reach"]) || 0;

  const x = d3.scaleLinear()
    .domain([0, xMax + (xMax/5)])
    .range([0, innerWidth]);

  const y = d3.scaleLinear()
    .domain([0, yMax + (yMax/5)])
    .range([innerHeight, 0]);

  /* =============================
     UPDATE AXES
  ============================= */

  xAxisG
    .attr("transform", `translate(0, ${innerHeight})`)
    .transition()
    .duration(500)
    .call(d3.axisBottom(x).tickFormat(d3.format(".2s")));


  yAxisG
    .transition()
    .duration(500)
    .call(d3.axisLeft(y).tickFormat(d3.format(".2s")));

  /* =============================
     DATA JOIN WITH TRANSITIONS
  ============================= */

  const circles = plot.selectAll("circle")
    .data(filteredData, d => d.Track); // KEY

  circles.join(

    // ENTER
    enter => enter
      .append("circle")
      .attr("cx", d => x(d["Spotify Streams"]))
      .attr("cy", d => y(d["Spotify Playlist Reach"]))
      .attr("r", 0)
      .attr("fill", "#1DB954")
      .attr("opacity", 0)
      .call(enter =>
        enter.transition()
          .duration(500)
          .attr("r", 5)
          .attr("opacity", 0.7)
      ),

    // UPDATE
    update => update
      .call(update =>
        update.transition()
          .duration(500)
          .attr("cx", d => x(d["Spotify Streams"]))
          .attr("cy", d => y(d["Spotify Playlist Reach"]))
      ),

    // EXIT
    exit => exit
      .call(exit =>
        exit.transition()
          .duration(400)
          .attr("r", 0)
          .attr("opacity", 0)
          .remove()
      )
  );

  /* =============================
     TOOLTIP (REBIND AFTER JOIN)
  ============================= */

  plot.selectAll("circle")
    .on("mouseover", function (event, d) {

      d3.select(this)
        .attr("stroke", "white")
        .attr("stroke-width", 2);

      tooltip
        .style("opacity", 1)
        .html(`
          <strong>${d.Track || "Track"}</strong><br>
          Artist: ${d.Artist}<br>
          Streams: ${d3.format(",")(d["Spotify Streams"])}<br>
          Reach: ${d3.format(",")(d["Spotify Playlist Reach"])}
        `);
    })
    .on("mousemove", function (event) {
      tooltip
        .style("left", (event.pageX + 12) + "px")
        .style("top", (event.pageY - 28) + "px");
    })
    .on("mouseout", function () {
      d3.select(this).attr("stroke", "none");
      tooltip.style("opacity", 0);
    });

  /* =============================
     ZOOM
  ============================= */

  const zoom = d3.zoom()
    .scaleExtent([0.9, 8])
    .extent([[0, 0], [innerWidth, innerHeight]])
    .translateExtent([[0, 0], [innerWidth, innerHeight]])
    .on("zoom", (event) => {

      const newX = event.transform.rescaleX(x);
      const newY = event.transform.rescaleY(y);

      plot.selectAll("circle")
        .attr("cx", d => newX(d["Spotify Streams"]))
        .attr("cy", d => newY(d["Spotify Playlist Reach"]));

      xAxisG.call(d3.axisBottom(newX).tickFormat(d3.format(".2s")));
      yAxisG.call(d3.axisLeft(newY).tickFormat(d3.format(".2s")));
    });

  svg.call(zoom);
}


/* =========================
    RENDER TOP ARTISTS

    top artists vs metrics
========================= */

function renderTopArtists(container, data) {
      if (!data) { 
    console.error("No data provided to renderTopArtists()");
    return;

};

    

    const metric = state.barChart.currentMetric;

    data = [...data].sort((a, b) => b[metric] - a[metric]);


    container.selectAll("*").remove();

    const width = container.node().getBoundingClientRect().width;
    const height = 500;

    const margin = { top: 40, right: 40, bottom: 60, left: 80 };

    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .style("width", "100%")
        .style("height", "auto");

    const chart = svg.append("g");

    // Scales
    const x = d3.scaleBand()
        .domain(data.map(d => d.Artist))
        .range([margin.left, width - margin.right])
        .padding(0.2);

    const y = d3.scaleLinear()
        .domain([0, d3.max(data, d => d[metric])])
        .range([height - margin.bottom, margin.top]);

    // Axes
    // X Axis
    chart.append("g")
        .attr("class", "x-axis")
        .attr("transform", `translate(0, ${height - margin.bottom})`)
        .call(d3.axisBottom(x))
        .selectAll("text")
        .attr("transform", "rotate(-20)")
        .style("text-anchor", "end");

    // Y Axis
    chart.append("g")
        .attr("class", "y-axis")
        .attr("transform", `translate(${margin.left}, 0)`)
        .call(d3.axisLeft(y).tickFormat(d3.format(".2s")));

    chart.append("text")
        .attr("class", "y-label")
        .attr("text-anchor", "middle")
        .attr("transform", "rotate(-90)")
        .attr("x", -height / 2)
        .attr("y", 20)
        .text(metric);

    


    const fullWidth = x.bandwidth();
    const shrinkAmount = fullWidth / 5;
    const barWidth = fullWidth - shrinkAmount;

        const bars = chart.selectAll("rect")
        .data(data)
        .enter()
        .append("rect")
        .attr("x", d => x(d.Artist) + shrinkAmount / 2)
        .attr("y", height - margin.bottom)
        .attr("width", barWidth)
        .attr("height", 0)
        .attr("fill", "#1DB954");

        // Animate upward
        bars.transition()
        .duration(5000)
        .attr("y", d => y(d[metric]))
        .attr("height", d => height - margin.bottom - y(d[metric]));

        // Hover effects
        bars
        .on("mouseover", function(event, d) {

            // Expand bar
            d3.select(this)
            .transition()
            .duration(200)
            .attr("x", x(d.Artist))
            .attr("width", fullWidth);

            // Show tooltip
            tooltip
            .style("opacity", 1)
            .html(`
                <strong>${d.Artist}</strong><br>
                Spotify Streams: ${d3.format(",")(d["Spotify Streams"])}<br>
                Reach: ${d3.format(",")(d["Total Reach"])}<br>
                Playlist Count: ${d3.format(",")(d["Playlist Count"])}<br>
                Popularity: ${d3.format(",")(d["Popularity"])}<br>



            `);

            const hoveredArtist = d.Artist;

            const artist_scatter = state.tracks.filter(track =>
            track.Artist === hoveredArtist
            );

            renderScatterPlot(
            d3.select("#scatter-chart"),
            artist_scatter
            );
        })
        .on("mousemove", function(event) {
            tooltip
            .style("left", event.pageX + 15 + "px")
            .style("top", event.pageY - 20 + "px");
        })
        .on("mouseout", function(event, d) {

            // Shrink back
            d3.select(this)
            .transition()
            .duration(200)
            .attr("x", x(d.Artist) + shrinkAmount / 2)
            .attr("width", barWidth);

            tooltip.style("opacity", 0);

            state.scatterFilter.hoveredArtist = null;

            renderScatterPlot(
            d3.select("#scatter-chart"),
            state.tracks
            );
        });

}



function renderPlatformComparison(container, data) {

    if (!data) { 
    console.error("No data provided to renderTopArtists()");
    return;

};

  const width = container.node().getBoundingClientRect().width;
  const height = 500;

  const margin = { top: 100, right: 40, bottom: 60, left: 80 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const metricKey = state.platformFilter.currentFilter.toLowerCase();

  /* =============================
     FORMAT + FILTER DATA
  ============================= */

  let formattedData = Object.entries(data).map(([platform, values]) => ({
    platform,
    value: values[metricKey],
    total: values.total,
    average: values.average,
    median: values.median
  }));

  // Apply legend visibility filtering
  formattedData = formattedData.filter(d =>
    state.platformVisibility[d.platform]
  );

  let svg = container.select("svg");

  if (svg.empty()) {

    svg = container.append("svg")
      .attr("width", width)
      .attr("height", height);

    const g = svg.append("g")
      .attr("class", "platform-group")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    g.append("g").attr("class", "x-axis");
    g.append("g").attr("class", "y-axis");
    g.append("g").attr("class", "bars");
    g.append("g").attr("class", "legend");


    g.append("text")
        .attr("class", "y-label")
        .attr("text-anchor", "middle")
        .attr("transform", "rotate(-90)")
        .attr("x", -innerHeight / 2)
        .attr("y", -55)
        .text(state.platformFilter.currentFilter);
        
  }

  svg
    .attr("width", width)
    .attr("height", height);

  const g = svg.select(".platform-group");
  const xAxisG = g.select(".x-axis");
  const yAxisG = g.select(".y-axis");
  const barsGroup = g.select(".bars");
  const legendGroup = g.select(".legend");

  /* =============================
     SCALES
  ============================= */

  const x = d3.scaleBand()
    .domain(formattedData.map(d => d.platform))
    .range([0, innerWidth])
    .padding(0.3);

  const y = d3.scaleLinear()
    .domain([0, d3.max(formattedData, d => d.value) || 0])
    .nice()
    .range([innerHeight, 0]);

  const color = d3.scaleOrdinal()
    .domain(Object.keys(data))
    .range(["#1DB954", "#69C9D0", "#FF0000"]);

  /* =============================
     UPDATE AXES WITH TRANSITION
  ============================= */

  xAxisG
    .attr("transform", `translate(0, ${innerHeight})`)
    .transition()
    .duration(600)
    .call(d3.axisBottom(x));

  yAxisG
    .transition()
    .duration(600)
    .call(d3.axisLeft(y).tickFormat(d3.format(".2s")));

    g.select(".y-label").text(state.platformFilter.currentFilter);

  /* =============================
     DATA JOIN WITH FULL TRANSITIONS
  ============================= */

  const bars = barsGroup
    .selectAll("rect")
    .data(formattedData, d => d.platform);

  bars.join(

    // ENTER
    enter => enter
      .append("rect")
      .attr("x", d => x(d.platform))
      .attr("width", x.bandwidth())
      .attr("y", innerHeight)
      .attr("height", 0)
      .attr("fill", d => color(d.platform))
      .attr("opacity", 0)
      .call(enter =>
        enter.transition()
          .duration(600)
          .attr("opacity", 1)
          .attr("y", d => y(d.value))
          .attr("height", d => innerHeight - y(d.value))
      ),

    // UPDATE
    update => update
      .call(update =>
        update.transition()
          .duration(600)
          .attr("x", d => x(d.platform))
          .attr("width", x.bandwidth())
          .attr("y", d => y(d.value))
          .attr("height", d => innerHeight - y(d.value))
      ),

    // EXIT
    exit => exit
      .call(exit =>
        exit.transition()
          .duration(500)
          .attr("y", innerHeight)
          .attr("height", 0)
          .attr("opacity", 0)
          .remove()
      )
  );

  /* =============================
     TOOLTIP
  ============================= */

  barsGroup.selectAll("rect")
    .on("mouseover", function (event, d) {

      d3.select(this)
        .attr("stroke", "white")
        .attr("stroke-width", 2);

      tooltip
        .style("opacity", 1)
        .html(`
          <strong>${d.platform}</strong><br>
          Total: ${d3.format(",")(d.total)}<br>
          Average: ${d3.format(",")(d.average)}<br>
          Median: ${d3.format(",")(d.median)}
        `);
    })
    .on("mousemove", function (event) {
      tooltip
        .style("left", event.pageX + 12 + "px")
        .style("top", event.pageY - 28 + "px");
    })
    .on("mouseout", function () {
      d3.select(this).attr("stroke", "none");
      tooltip.style("opacity", 0);
    });

  /* =============================
     INTERACTIVE LEGEND
  ============================= */

  const legendItems = legendGroup
    .attr("transform", `translate(${innerWidth - 150}, -40)`)
    .selectAll(".legend-item")
    .data(Object.keys(data));

  const legendEnter = legendItems.enter()
    .append("g")
    .attr("class", "legend-item")
    .attr("transform", (d, i) => `translate(0, ${i * 20})`)
    .style("cursor", "pointer")
    .on("click", function (event, platform) {

      // Prevent hiding last platform
      const visibleCount = Object.values(state.platformVisibility)
        .filter(v => v).length;

      if (visibleCount === 1 && state.platformVisibility[platform]) return;

      state.platformVisibility[platform] =
        !state.platformVisibility[platform];

      renderPlatformComparison(container, data);
    });

  legendEnter.append("rect")
    .attr("width", 12)
    .attr("height", 12);

  legendEnter.append("text")
    .attr("x", 18)
    .attr("y", 10)
    .attr("fill", "white")
    .text(d => d);

  const legendMerge = legendEnter.merge(legendItems);

  legendMerge.select("rect")
    .transition()
    .duration(300)
    .attr("fill", d => color(d))
    .attr("opacity", d =>
      state.platformVisibility[d] ? 1 : 0.3
    );

  legendItems.exit().remove();
}