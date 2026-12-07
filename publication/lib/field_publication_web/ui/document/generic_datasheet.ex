defmodule FieldPublicationWeb.Presentation.Document.GenericDatasheet do
  use FieldPublicationWeb, :live_component

  import FieldPublicationWeb.UI.Components.Data.{
    DocumentLink,
    Field,
    Image
  }

  alias FieldPublication.Publication

  alias FieldPublication.Publication.{
    Document,
    FieldGroup,
    RelationGroup
  }

  alias FieldPublicationWeb.UI.Components.DocumentMap

  def render(assigns) do
    ~H"""
    <div class="flex flex-col lg:flex-row">
      <div class={if @live_action == :maximized, do: "lg:basis-1/4", else: "lg:basis-2/3"}>
        <% depicted_in = Document.get_relation(@doc, "isDepictedIn") %>
        <%= if depicted_in do %>
          <.toggle_section section_id="image-list">
            <:heading_block>
              <.relation_heading relation={depicted_in} />
            </:heading_block>
            <:content_block>
              <div class="flex flex-wrap gap-1 mt-2 mb-5">
                <%= for %Document{} = doc <- depicted_in.docs do %>
                  <.link navigate={
                    ~p"/projects/#{@publication.project_identifier}/#{@publication.draft_date}/#{doc.id}"
                  }>
                    <.img_element
                      class="h-full object-contain p-2 bg-primary/20 hover:bg-primary/80"
                      size="^!250,250"
                      project={@publication.project_identifier}
                      uuid={doc.id}
                      alt={"Project image '#{doc.identifier}' (#{pick_default_translation(doc.category.labels)})"}
                    />
                  </.link>
                <% end %>
              </div>
            </:content_block>
          </.toggle_section>
        <% end %>
        <.toggle_section section_id="data_sheet">
          <:heading_block>
            Data <.icon class="text-black/40 font-bold" name="hero-table-cells" />
          </:heading_block>
          <:content_block>
            <% type_relation =
              Enum.find(@doc.relations, fn %RelationGroup{name: relation_name} ->
                relation_name == "isInstanceOf"
              end) %>
            <.grouped_document_links
              docs={type_relation.docs}
              image_count={10}
            />
            <%= for %FieldGroup{} = group <- @doc.groups do %>
              <.render_field_group group={group} publication={@publication} />
            <% end %>
          </:content_block>
        </.toggle_section>

        <%= for other_relation <- Enum.reject(
          @doc.relations,
          fn %RelationGroup{name: relation_name} -> relation_name in ["isDepictedIn", "hasDefaultMapLayer", "hasMapLayer", "isInstanceOf"] end
          )  do %>
          <.toggle_section section_id={"relations_section_#{other_relation.name}"}>
            <:heading_block>
              <.relation_heading relation={other_relation} />
            </:heading_block>
            <:content_block>
              <.grouped_document_links
                docs={other_relation.docs}
                image_count={10}
                geometry_indicator={true}
                hover_target={"generic_doc_map_#{@live_action}"}
              />
            </:content_block>
          </.toggle_section>
        <% end %>

        <.toggle_section :if={!Enum.empty?(@siblings)} section_id="sibling_section">
          <:heading_block>
            Lies among <span class="text-black/40 font-bold">{Enum.count(@siblings)}</span>
          </:heading_block>
          <:content_block>
            <.grouped_document_links
              docs={@siblings}
              image_count={10}
              geometry_indicator={true}
              hover_target={"generic_doc_map_#{@live_action}"}
            />
          </:content_block>
        </.toggle_section>

        <.toggle_section section_id="data_formats">
          <:heading_block>
            Data formats
          </:heading_block>
          <:content_block>
            <ul class="ml-0 list-none">
              <li>
                <a
                  class="mb-1"
                  target="_blank"
                  href={
                    ~p"/api/v1/#{@publication.project_identifier}/#{@publication.draft_date}/doc/#{@doc.id}"
                  }
                >
                  <span class="text-center inline-block w-5" style="block">{"{}"}</span>
                  View JSON (raw)
                </a>
              </li>
              <li>
                <a
                  class="mb-1"
                  target="_blank"
                  href={
                    ~p"/api/v1/#{@publication.project_identifier}/#{@publication.draft_date}/doc/#{@doc.id}/extended"
                  }
                >
                  <span class="text-center inline-block w-5" style="block">{"{}"}</span>
                  View JSON (extended)
                </a>
              </li>
            </ul>
          </:content_block>
        </.toggle_section>
      </div>
      <div
        class={"#{if @live_action == :maximized, do: "lg:basis-3/4", else: "lg:basis-1/3"} lg:pl-4 relative"}
        id="map-offset-element"
      >
        <div class="sticky top-0">
          <.group_heading>
            Geometry <span class="text-black/40 text-sm font-bold">{@geometry_type}</span>
            <% url =
              if @live_action == :maximized do
                ~p"/projects/#{@publication.project_identifier}/#{@publication.draft_date}/#{@doc.id}"
              else
                ~p"/projects/#{@publication.project_identifier}/#{@publication.draft_date}/#{@doc.id}/maximized"
              end %>
            <.link patch={url}>
              <.icon name="hero-arrows-pointing-out" />
            </.link>
          </.group_heading>
          <.live_component
            module={DocumentMap}
            id={"generic_doc_map_#{@live_action}"}
            style="width:100%; height: calc(100vh * 0.95);"
            doc={@doc}
            publication={@publication}
            explicit_uuids={Enum.map(@siblings, fn %Document{id: id} -> id end)}
            offset_base_element="map-offset-element"
          />
        </div>
      </div>
    </div>
    """
  end

  def update(
        %{
          doc: %Document{} = doc,
          publication: %Publication{} = publication,
          live_action: live_action,
          siblings: siblings
        },
        socket
      ) do
    geometry_type =
      case doc.geometry do
        %{"type" => type} ->
          type

        _ ->
          "None"
      end

    {
      :ok,
      socket
      |> assign(:doc, doc)
      |> assign(:publication, publication)
      |> assign(:geometry_type, geometry_type)
      |> assign(:live_action, live_action)
      |> assign(:siblings, siblings)
    }
  end
end
